#!/usr/bin/env bash
# Prepares a Debian/Ubuntu/Mint computer to install the Barham IPA on an iPhone.
set -euo pipefail
command -v apt >/dev/null || { echo "This script is only for Ubuntu, Mint or Debian."; exit 1; }
[ "$(dpkg --print-architecture)" = amd64 ] || { echo "This computer is not amd64."; exit 1; }
dl="$(xdg-user-dir DOWNLOAD 2>/dev/null || echo "$HOME/Downloads")"

sudo apt update
sudo apt install -y usbmuxd curl unzip python3

tmp="$(mktemp -d)"
url="$(curl -fsSL https://api.github.com/repos/nab138/iloader/releases/latest | python3 -c '
import json,sys
a=[x["browser_download_url"] for x in json.load(sys.stdin)["assets"] if x["name"].endswith(".deb") and "amd64" in x["name"]]
print(a[0] if a else "")')"
[ -n "$url" ] || { echo "iloader .deb not found. Download it by hand."; exit 1; }
curl -fL "$url" -o "$tmp/iloader.deb"
chmod 755 "$tmp"
sudo apt install -y "$tmp/iloader.deb"

mkdir -p "$HOME/barham"
if [ -f "$dl/berhemyball-ipa.zip" ]; then
  unzip -o "$dl/berhemyball-ipa.zip" berhemyball.ipa -d "$HOME/barham"
elif [ -f "$dl/berhemyball.ipa" ]; then
  cp "$dl/berhemyball.ipa" "$HOME/barham/"
else
  echo "iloader is installed, but the app file is missing."
  echo "Download berhemyball-ipa from GitHub into $dl and run this script again."
  exit 1
fi
echo
echo "READY. App file: $HOME/barham/berhemyball.ipa"
