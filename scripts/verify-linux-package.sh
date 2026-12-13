#!/usr/bin/env bash
# Run inside a disposable Ubuntu container, never on the developer's host.
set -euo pipefail
if [[ "$(uname -s)" != Linux || "$(id -u)" != 0 ]]; then
  echo 'Run this check as root inside a disposable Ubuntu container.' >&2
  exit 1
fi
package_dir="${1:?Supply the directory containing one release .deb}"
packages=("$package_dir"/*.deb)
if [[ ${#packages[@]} != 1 || ! -f "${packages[0]}" ]]; then
  echo 'Expected exactly one release .deb.' >&2
  exit 1
fi
package="${packages[0]}"
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$package"
dpkg-query -W -f='${Status}\n' libwayland-client0 | grep -Fx 'install ok installed'
control_dependencies="$(dpkg-deb -f "$package" Depends)"
if [[ "$control_dependencies" != *libwayland-client0* ]]; then
  echo 'The release .deb must explicitly depend on libwayland-client0.' >&2
  exit 1
fi
binary=/usr/bin/free-code-editor
test -x "$binary"
dependencies="$(ldd "$binary")"
printf '%s\n' "$dependencies"
if [[ "$dependencies" == *'not found'* ]]; then
  echo 'Release executable has unresolved shared libraries.' >&2
  exit 1
fi
cjk_fonts="$(fc-list :lang=zh family)"
if [[ -z "$cjk_fonts" ]]; then
  echo 'The installed package has no usable Chinese font.' >&2
  exit 1
fi
printf 'CJK fonts:\n%s\n' "$cjk_fonts"
echo 'Debian runtime dependencies verified; GUI and AppImage remain separate checks.'
