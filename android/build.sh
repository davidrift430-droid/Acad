#!/usr/bin/env bash
# Gera o APK do Elemental God a partir da pasta ../alquimia (sem Gradle).
# Requer: JDK 17+, Android SDK com platforms;android-34 e build-tools;34.0.0.
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android}}"
BT="$SDK/build-tools/34.0.0"; JAR="$SDK/platforms/android-34/android.jar"
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT"/{assets/www,res,gen,classes}

# 1. Jogo como assets (sem testes e sem service worker, desnecessário no app)
cp -r ../alquimia/. "$OUT/assets/www/" && rm -rf "$OUT/assets/www/"{tests,sw.js,README.md}

# 2. Recursos e manifesto
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" --manifest AndroidManifest.xml -A "$OUT/assets" \
  --java "$OUT/gen" "$OUT/res.zip" --min-sdk-version 24 --target-sdk-version 34

# 3. Código Java -> DEX
javac -nowarn -g -source 8 -target 8 -Xlint:-options -classpath "$JAR" -d "$OUT/classes" \
  $(find src "$OUT/gen" -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -q base.apk classes.dex)

# 4. Alinhar e assinar
KS=elementalgod.keystore
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -alias eg -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass elementalgod -keypass elementalgod -dname "CN=Elemental God" >/dev/null 2>&1
"$BT/zipalign" -f 4 "$OUT/base.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:elementalgod --key-pass pass:elementalgod \
  --out ElementalGod.apk "$OUT/aligned.apk"
"$BT/apksigner" verify ElementalGod.apk && echo "OK: $(pwd)/ElementalGod.apk ($(du -h ElementalGod.apk | cut -f1))"
