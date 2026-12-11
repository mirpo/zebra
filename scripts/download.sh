#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."

hpo=https://github.com/obophenotype/human-phenotype-ontology/releases/download/v2026-09-01
files="
data $hpo/hp.obo
data $hpo/phenotype.hpoa
data $hpo/genes_to_disease.txt
data https://github.com/monarch-initiative/phenopacket-store/releases/download/0.1.27/all_phenopackets.zip
models https://huggingface.co/unsloth/medgemma-2-26B-A4B-it-GGUF/resolve/main/medgemma-2-26B-A4B-it-UD-IQ2_M.gguf
"

missing=()
total=0
while read -r folder url; do
  case " $* " in *" $folder "*) ;; *) continue ;; esac
  file="$folder/${url##*/}"
  if [ -f "$file" ]; then
    echo "ok   $file"
    continue
  fi
  size=$(curl -sfIL "$url" | awk 'tolower($1) == "content-length:" { n = $2 + 0 } END { print n }')
  echo "get  $file  $((size / 1000000)) MB"
  missing+=("$file $url")
  total=$((total + size))
done <<< "$files"

if [ ${#missing[@]} -eq 0 ]; then
  echo "Nothing to download."
  exit 0
fi
read -rp "About to download $(awk "BEGIN { printf \"%.2f\", $total / 1e9 }") GB. Continue? [y/N] " answer || exit 0
[ "$answer" = y ] || exit 0

for item in "${missing[@]}"; do
  file=${item%% *}
  echo "$file"
  curl -fL -C - --progress-bar -o "$file.part" "${item#* }"
  mv "$file.part" "$file"
done
