import type * as Monaco from 'monaco-editor';
type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
type Entry = { path: () => string; composing: boolean; disposables: Monaco.IDisposable[] };
type Request = { id: string; controller: AbortController; sent: boolean };
const encoder = new TextEncoder();
export function boundedContext(value: string, limit: number, tail = false): string {
  const characters = Array.from(value.replace(/^[\udc00-\udfff]|[\ud800-\udbff]$/g, ''));
  if (tail) characters.reverse();
  let size = 0; const result: string[] = [];
  for (const char of characters) { const bytes = encoder.encode(char).length; if (size + bytes > limit) break; size += bytes; result.push(char); }
  return (tail ? result.reverse() : result).join('');
}
/** One provider per app. Only focused, editable CodePane models can request suggestions. */
export class AiInlineBridge {
  private editors = new Map<Monaco.editor.IStandaloneCodeEditor, Entry>();
  private provider: Monaco.IDisposable;
  private enabled = false;
  private root = '';
  private pending?: Request;
  private generation = 0;
  private lastSent = 0;
  private backoff = 0;
  private suppressed = '';
  private cache?: { key: string; text: string };
  private removeListeners: () => void;
  constructor(private api: typeof Monaco, private invoke: Invoke, private report: (text: string) => void,
    private timing = { debounce: 800, interval: 2000, id: () => crypto.randomUUID() }) {
    this.provider = api.languages.registerInlineCompletionsProvider('*', {
      provideInlineCompletions: (model, position, context, token) => this.provide(model, position, context, token),
      freeInlineCompletions: () => {},
    });
    const cancel = () => this.cancel();
    if (typeof window !== 'undefined') window.addEventListener('blur', cancel);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', cancel);
    this.removeListeners = () => {
      if (typeof window !== 'undefined') window.removeEventListener('blur', cancel);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', cancel);
    };
  }
  configure(root: string, enabled: boolean) {
    this.cancel(); this.root = root; this.enabled = enabled; this.backoff = 0; this.suppressed = '';
    for (const editor of this.editors.keys()) editor.trigger('ai-inline', 'editor.action.inlineSuggest.hide', {});
  }
  attach(editor: Monaco.editor.IStandaloneCodeEditor, path: () => string) {
    if (this.editors.has(editor)) return;
    const entry: Entry = { path, composing: false, disposables: [] };
    this.editors.set(editor, entry);
    entry.disposables.push(
      editor.onDidChangeModelContent(() => { this.suppressed = ''; this.cancel(); }),
      editor.onDidChangeCursorPosition(() => this.cancel()),
      editor.onDidChangeModel(() => this.cancel()),
      editor.onDidBlurEditorText(() => this.cancel()),
      editor.onDidCompositionStart(() => { entry.composing = true; this.cancel(); }),
      editor.onDidCompositionEnd(() => { entry.composing = false; }),
      editor.onKeyDown(event => { if (event.keyCode === this.api.KeyCode.Escape) { this.suppressed = this.key(editor.getModel(), editor.getPosition()); this.cancel(); } }),
      editor.addAction({ id: 'free-code-editor.ai-inline', label: 'AI 行內補全 / AI Inline Completion', keybindings: [this.api.KeyMod.Alt | this.api.KeyCode.Backslash],
        run: () => { if (!this.enabled) { this.report('請先在 AI 設定啟用行內補全'); return; } this.suppressed = ''; editor.trigger('ai-inline', 'editor.action.inlineSuggest.trigger', {}); } }),
      editor.onDidDispose(() => { this.cancel(); this.editors.delete(editor); for (const disposable of entry.disposables) disposable.dispose(); }),
    );
  }
  private key(model: Monaco.editor.ITextModel | null, position: Monaco.IPosition | null) {
    return model && position ? `${model.uri.toString()}:${model.getVersionId()}:${model.getLanguageId()}:${position.lineNumber}:${position.column}` : '';
  }
  cancel() {
    const shown = !!this.cache || !!this.pending;
    this.generation++; this.cache = undefined;
    const request = this.pending; this.pending = undefined;
    if (request) { request.controller.abort(); if (request.sent) void this.invoke('ai_inline_cancel', { requestId: request.id }).catch(() => {}); }
    if (shown) this.report('');
  }
  private async pause(milliseconds: number, signal: AbortSignal) {
    if (signal.aborted) return;
    await new Promise<void>(resolve => {
      const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); };
      const timer = setTimeout(finish, milliseconds); signal.addEventListener('abort', finish, { once: true });
    });
  }
  async provide(model: Monaco.editor.ITextModel, position: Monaco.Position, context: Monaco.languages.InlineCompletionContext, token: Monaco.CancellationToken): Promise<Monaco.languages.InlineCompletions> {
    const empty = { items: [] };
    const editor = [...this.editors.keys()].find(value => value.getModel() === model && value.hasTextFocus());
    const entry = editor && this.editors.get(editor);
    const valid = () => !!editor && !!entry && this.enabled && !!this.root && !entry.composing && !model.isDisposed() && editor.hasTextFocus()
      && !editor.getOption(this.api.editor.EditorOption.readOnly) && editor.getSelections()?.length === 1 && !!editor.getSelection()?.isEmpty()
      && (typeof document === 'undefined' || document.visibilityState !== 'hidden' && document.hasFocus());
    if (!valid() || !editor || !entry || token.isCancellationRequested) return empty;
    if (context.selectedSuggestionInfo) { this.cancel(); return empty; }
    const explicit = context.triggerKind === this.api.languages.InlineCompletionTriggerKind.Explicit;
    const key = this.key(model, position), root = this.root, path = entry.path();
    if (key === this.suppressed || !explicit && Date.now() < this.backoff) return empty;
    if (this.cache?.key === key) return this.result(this.cache.text, model, position);
    this.cancel(); const generation = this.generation;
    const request: Request = { id: this.timing.id(), controller: new AbortController(), sent: false }; this.pending = request;
    const cancellation = token.onCancellationRequested(() => { if (this.pending === request) this.cancel(); });
    const fresh = () => valid() && !request.controller.signal.aborted && !token.isCancellationRequested && this.generation === generation && this.root === root
      && entry.path() === path && editor.getModel() === model && this.key(model, editor.getPosition()) === key;
    try {
      if (!explicit) await this.pause(Math.max(this.timing.debounce, this.timing.interval - (Date.now() - this.lastSent)), request.controller.signal);
      if (!fresh()) return empty;
      const offset = model.getOffsetAt(position), end = model.getOffsetAt(model.getFullModelRange().getEndPosition());
      const before = model.getPositionAt(Math.max(0, offset - 8192)), after = model.getPositionAt(Math.min(end, offset + 4096));
      const prefix = boundedContext(model.getValueInRange(new this.api.Range(before.lineNumber, before.column, position.lineNumber, position.column)), 8192, true);
      const suffix = boundedContext(model.getValueInRange(new this.api.Range(position.lineNumber, position.column, after.lineNumber, after.column)), 4096);
      if (!prefix.trim() && !explicit) return empty;
      request.sent = true; this.lastSent = Date.now(); this.report('行內補全請求中…');
      const text = await this.invoke<string>('ai_inline_complete', { request: { requestId: request.id, workspaceRoot: root, path, language: model.getLanguageId(), prefix, suffix } });
      if (!fresh()) return empty;
      this.cache = { key, text }; this.report(text ? 'Tab 接受 · Esc 隱藏' : '無行內建議');
      return this.result(text, model, position);
    } catch (error) {
      if (fresh() && !/cancel|disabled|Workspace changed|Agent task is running/i.test(String(error))) { this.backoff = Date.now() + 30000; this.report(String(error)); }
      return empty;
    } finally { cancellation.dispose(); if (this.pending === request) this.pending = undefined; }
  }
  private result(text: string, model: Monaco.editor.ITextModel, position: Monaco.Position): Monaco.languages.InlineCompletions {
    if (!text || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text) || encoder.encode(text).length > 4096) return { items: [] };
    const insertText = text.replace(/\r\n|\r|\n/g, model.getEOL());
    if (insertText.includes(model.getEOL()) && position.column !== model.getLineMaxColumn(position.lineNumber)) return { items: [] };
    return { items: [{ insertText, range: new this.api.Range(position.lineNumber, position.column, position.lineNumber, position.column) }], suppressSuggestions: false };
  }
  dispose() {
    this.cancel(); this.enabled = false; this.provider.dispose(); this.removeListeners();
    for (const entry of this.editors.values()) for (const disposable of entry.disposables) disposable.dispose();
    this.editors.clear();
  }
}
