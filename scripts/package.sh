#!/usr/bin/env zsh
set -e

npm run build

rm -rf pimbalizador pimbalizador.zip
mkdir -p pimbalizador/unpacked

cp -r dist/. pimbalizador/unpacked/
cp guia.pdf pimbalizador/guia.pdf

zip -r pimbalizador.zip pimbalizador/

rm -rf pimbalizador/

echo "Done: pimbalizador.zip"
