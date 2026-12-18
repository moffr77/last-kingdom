#!/bin/bash
# Build آخر مملكة from a clean clone, with no arguments.
#
#   python3 build.py     the whole game into one index.html
#   aapt2/javac/d8       the APK around it
#
# Signing is optional. With SIGNING_B64 (the CI secret: JSON holding
# keystore_b64, store_pass, key_pass, key_alias) or KEYSTORE + KS_PASS +
# KEY_ALIAS in the environment the APK is signed with that key; without either
# the same APK comes out unsigned and the build still succeeds.
set -euo pipefail
cd "$(dirname "$0")"

V=$(tr -d ' \n\r\t' < VERSION)
IFS=. read -r MA MI PA <<< "$V"
CODE=$(( MA * 10000 + MI * 100 + PA ))

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
BT=$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1); BT=${BT%/}
PLAT=$(ls "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1)
if [ -z "${BT:-}" ] || [ -z "${PLAT:-}" ]; then
  echo "no Android SDK found: set ANDROID_HOME to an SDK with build-tools and a platform" >&2
  exit 1
fi
command -v javac >/dev/null 2>&1 || { echo "no javac: set JAVA_HOME to a JDK" >&2; exit 1; }

echo "[1/5] index.html (version $V)"
python3 build.py

echo "[2/5] stage res, assets and the manifest"
rm -rf build dist
mkdir -p build/gen build/classes build/dex build/stage/assets dist
cp -r res build/stage/res
cp index.html build/stage/assets/index.html
python3 - "$V" "$CODE" <<'PY'
import re, sys
v, code = sys.argv[1], sys.argv[2]
src = open('AndroidManifest.xml', encoding='utf-8').read()
out, n1 = re.subn(r'android:versionName="[^"]*"', 'android:versionName="%s"' % v, src)
out, n2 = re.subn(r'android:versionCode="[0-9]+"', 'android:versionCode="%s"' % code, out)
if n1 != 1 or n2 != 1:
    sys.exit('AndroidManifest.xml: expected exactly one versionName and one versionCode')
open('build/stage/AndroidManifest.xml', 'w', encoding='utf-8').write(out)
print('manifest: versionName %s versionCode %s' % (v, code))
PY

echo "[3/5] aapt2 + javac + d8"
"$BT/aapt2" compile --dir build/stage/res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$PLAT" \
  --manifest build/stage/AndroidManifest.xml build/res.zip \
  --java build/gen -A build/stage/assets \
  --min-sdk-version 21 --target-sdk-version 33
javac -nowarn -encoding UTF-8 -source 8 -target 8 -classpath "$PLAT" \
  -d build/classes MainActivity.java $(find build/gen -name '*.java')
"$BT/d8" --lib "$PLAT" --min-api 21 --release --output build/dex $(find build/classes -name '*.class')

echo "[4/5] package and align"
cp build/base.apk build/unsigned.apk
touch -t 198001010000 build/dex/classes.dex
( cd build/dex && zip -q -X ../unsigned.apk classes.dex )
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

echo "[5/5] sign"
APK="dist/last-kingdom-$V.apk"
if [ -n "${SIGNING_B64:-}" ]; then
  # The secret is either a JSON bundle (keystore_b64 + store_pass + key_pass +
  # key_alias) or the keystore itself, base64-encoded, with the passwords in
  # KS_PASS / KEY_PASS / KEY_ALIAS.
  case "$SIGNING_B64" in
    \{*) printf '%s' "$SIGNING_B64" > build/signing.bin ;;
    *) printf '%s' "$SIGNING_B64" | base64 -d > build/signing.bin ;;
  esac
  if python3 tools/read-signing.py build/signing.bin; then
    KS=build/ks.jks; KSPASS=file:build/kspass; KPASS=file:build/keypass; ALIAS=$(cat build/alias)
  elif [ -n "${KS_PASS:-}" ] && [ -n "${KEY_ALIAS:-}" ]; then
    mv build/signing.bin build/ks.jks
    KS=build/ks.jks; KSPASS="pass:${KS_PASS}"; KPASS="pass:${KEY_PASS:-$KS_PASS}"; ALIAS=${KEY_ALIAS}
  else
    echo "SIGNING_B64 holds a keystore but no password came with it (KS_PASS / KEY_ALIAS): building unsigned" >&2
    KS=""
  fi
elif [ -n "${KEYSTORE:-}" ]; then
  KS=$KEYSTORE; KSPASS="pass:${KS_PASS:?set KS_PASS}"; KPASS="pass:${KEY_PASS:-$KS_PASS}"; ALIAS=${KEY_ALIAS:?set KEY_ALIAS}
else
  KS=""
fi

if [ -n "$KS" ]; then
  "$BT/apksigner" sign --ks "$KS" --ks-pass "$KSPASS" --key-pass "$KPASS" --ks-key-alias "$ALIAS" \
    --min-sdk-version 21 --v1-signing-enabled=true --v2-signing-enabled=true --v3-signing-enabled=true \
    --out "$APK" build/aligned.apk
  "$BT/apksigner" verify --print-certs "$APK" | head -3
else
  echo "no keystore in the environment: the same APK, unsigned"
  cp build/aligned.apk "$APK"
fi

ls -l "$APK"
unzip -l "$APK" | tail -4
sha256sum "$APK" | tee dist/SHA256SUMS
