import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let api;
try { const ts = await import('typescript'); const js = ts.transpileModule(readFileSync(new URL('../src/ai-inline.ts', import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText; api = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`); }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error; }
function setup(complete = async () => 'hello', debounce = 0) {
  let text = 'const 中文😀 = ', version = 1, position = { lineNumber: 1, column: text.length + 1 }, readOnly = false;
  const requests = [], statuses = [], handlers = new Map();
  const event = name => handler => { const list = handlers.get(name) ?? []; list.push(handler); handlers.set(name, list); return { dispose() { const i = list.indexOf(handler); if (i >= 0) list.splice(i, 1); } }; };
  const emit = (name, value) => { for (const handler of [...handlers.get(name) ?? []]) handler(value); };
  class Range { constructor(startLineNumber, startColumn, endLineNumber, endColumn) { Object.assign(this, { startLineNumber, startColumn, endLineNumber, endColumn }); } }
  const offset = p => text.split('\n').slice(0, p.lineNumber - 1).reduce((a, b) => a + b.length + 1, 0) + p.column - 1;
  const at = i => { const parts = text.slice(0, i).split('\n'); return { lineNumber: parts.length, column: parts.at(-1).length + 1 }; };
  const model = { uri: { toString: () => 'file:///project/a.ts' }, getVersionId: () => version, getLanguageId: () => 'typescript', isDisposed: () => false,
    getOffsetAt: offset, getPositionAt: at, getFullModelRange: () => ({ getEndPosition: () => at(text.length) }), getValueInRange: r => text.slice(offset({ lineNumber: r.startLineNumber, column: r.startColumn }), offset({ lineNumber: r.endLineNumber, column: r.endColumn })), getEOL: () => '\r\n', getLineMaxColumn: line => text.split('\n')[line - 1].length + 1,
    getValue: () => { throw Error('Never read the entire document'); } };
  const editor = { getModel: () => model, getPosition: () => position, hasTextFocus: () => true, getOption: () => readOnly, getSelections: () => [{}], getSelection: () => ({ isEmpty: () => true }), trigger() {}, addAction: () => ({ dispose() {} }),
    onDidChangeModelContent: event('content'), onDidChangeCursorPosition: event('cursor'), onDidChangeModel: event('model'), onDidBlurEditorText: event('blur'), onDidCompositionStart: event('compositionStart'), onDidCompositionEnd: event('compositionEnd'), onKeyDown: event('key'), onDidDispose: event('dispose') };
  let serial = 0;
  const monaco = { Range, languages: { registerInlineCompletionsProvider: () => ({ dispose() {} }), InlineCompletionTriggerKind: { Explicit: 1 } }, editor: { EditorOption: { readOnly: 1 } }, KeyCode: { Escape: 9, Backslash: 93 }, KeyMod: { Alt: 512 } };
  const bridge = new api.AiInlineBridge(monaco, async (command, args) => { requests.push({ command, args }); return command === 'ai_inline_complete' ? complete(args) : undefined; }, text => statuses.push(text), { debounce, interval: 0, id: () => `request-${++serial}` });
  bridge.attach(editor, () => 'a.ts'); bridge.configure('/project', true);
  const token = () => { const callbacks = []; return { isCancellationRequested: false, onCancellationRequested(callback) { callbacks.push(callback); return { dispose() {} }; }, cancel() { this.isCancellationRequested = true; callbacks.forEach(callback => callback()); } }; };
  return { bridge, model, requests, statuses, emit, token, position: () => position, readonly: value => { readOnly = value; }, edit(value) { text = value; version++; position = at(text.length); emit('content'); }, request(context = {}, t = token()) { return bridge.provide(model, position, { triggerKind: 1, selectedSuggestionInfo: undefined, ...context }, t); } };
}
test('inline context is UTF-8 bounded without splitting Chinese or supplementary characters', { skip: !api }, () => {
  assert.equal(api.boundedContext('中文😀', 6), '中文'); assert.equal(api.boundedContext('中文😀', 7, true), '文😀');
  assert.equal(api.boundedContext('\ude00abc', 100), 'abc');
});
test('suggestions remain plain text, preserve CRLF and cache the same version', { skip: !api }, async () => {
  const s = setup(async () => '\tline1\n${literal}');
  const result = await s.request(); assert.equal(result.items[0].insertText, '\tline1\r\n${literal}'); assert.equal(result.suppressSuggestions, false);
  assert.equal(s.requests[0].args.request.prefix, 'const 中文😀 = '); assert.equal(s.requests[0].args.request.workspaceRoot, '/project');
  await s.request(); assert.equal(s.requests.length, 1); s.bridge.dispose();
});
test('late replies after typing are cancelled and never shown', { skip: !api }, async () => {
  let resolve; const s = setup(() => new Promise(done => { resolve = done; }));
  const pending = s.request(); s.edit('new text'); resolve('stale'); assert.deepEqual((await pending).items, []);
  assert(s.requests.some(r => r.command === 'ai_inline_cancel')); s.bridge.dispose();
});
test('IME composition, LSP suggestions, readonly and disabled mode never send context', { skip: !api }, async () => {
  const s = setup(); s.emit('compositionStart'); assert.deepEqual((await s.request()).items, []); s.emit('compositionEnd');
  await s.request({ selectedSuggestionInfo: {} }); s.readonly(true); await s.request(); s.readonly(false); s.bridge.configure('/project', false); await s.request();
  assert.equal(s.requests.length, 0); s.bridge.dispose();
});
test('debounced cancellation prevents network dispatch and Escape suppresses the same snapshot', { skip: !api }, async () => {
  const s = setup(undefined, 200); const token = s.token(); const pending = s.request({ triggerKind: 0 }, token); token.cancel();
  assert.deepEqual((await pending).items, []); assert.equal(s.requests.length, 0);
  s.emit('key', { keyCode: 9 }); await s.request(); assert.equal(s.requests.length, 0); s.bridge.dispose();
});
test('workspace changes reject responses even when the transport ignores cancellation', { skip: !api }, async () => {
  let resolve; const s = setup(() => new Promise(done => { resolve = done; })); const pending = s.request();
  s.bridge.configure('/other', true); resolve('wrong workspace'); assert.deepEqual((await pending).items, []); s.bridge.dispose();
});
