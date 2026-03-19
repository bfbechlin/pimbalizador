#!/usr/bin/env zsh
set -e

npm run build
npm run build:guide

rm -rf pimbalizador pimbalizador.zip
mkdir -p pimbalizador/unpacked

cp -r dist/. pimbalizador/unpacked/
cp docs/guia.pdf pimbalizador/guia.pdf

zip -r pimbalizador.zip pimbalizador/

rm -rf pimbalizador/

echo "Done: pimbalizador.zip"
