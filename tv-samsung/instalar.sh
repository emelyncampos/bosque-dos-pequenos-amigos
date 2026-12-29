#!/usr/bin/env bash
# O Bosque dos Pequenos Amigos · instala o aplicativo na TV Samsung, pelo Mac ou Linux.
# Não pede nem lê senhas: o certificado fica no Certificate Manager do Tizen Studio.
# Uso:  bash instalar.sh <IP da TV> <endereço do seu jogo> <perfil do certificado>
set -euo pipefail

USO="Uso: bash instalar.sh <IP da TV> <endereço do seu jogo> <perfil do certificado>"
TV_IP="${1:?$USO}"; JOGO="${2:?$USO}"; PERFIL="${3:?$USO}"
JOGO="${JOGO%/}"
[[ "$JOGO" =~ ^https?://[A-Za-z0-9.:-]+$ ]] || { echo "O endereço precisa ser como https://meu-bosque.pages.dev"; exit 1; }

AQUI="$(cd "$(dirname "$0")" && pwd)"
STUDIO="${TIZEN_STUDIO:-$HOME/tizen-studio}"
TIZEN="$STUDIO/tools/ide/bin/tizen"
SDB="$STUDIO/tools/sdb"
[[ -x "$TIZEN" ]] || { echo "Não achei o Tizen Studio em $STUDIO. Se está em outro lugar, comece o comando com TIZEN_STUDIO=/caminho"; exit 1; }

SAIDA="$(mktemp -d)"
trap 'rm -rf "$SAIDA"' EXIT
cp -R "$AQUI/app" "$SAIDA/app"
for ARQUIVO in app.js config.xml; do
  sed "s#https://ENDERECO-DO-JOGO#$JOGO#g" "$AQUI/app/$ARQUIVO" > "$SAIDA/app/$ARQUIVO"
done

echo "1/4 · Conectando à TV em ${TV_IP}…"
ALVO=""
# A TV aparece como "offline" enquanto a conexão se abre: espera, e recomeça do zero no meio do caminho.
for VEZ in 1 2 3 4 5 6 7 8 9 10; do
  [[ "$VEZ" == 6 ]] && { "$SDB" kill-server >/dev/null 2>&1 || true; sleep 1; }
  "$SDB" connect "$TV_IP:26101" >/dev/null 2>&1 || true
  sleep 2
  ALVO="$("$SDB" devices | awk -v ip="$TV_IP:" 'index($1, ip) == 1 && $2 == "device" { print $3; exit }')"
  [[ -n "$ALVO" ]] && break
done
[[ -n "$ALVO" ]] || { echo "A TV não respondeu. Confira: modo de desenvolvedor ligado com o IP deste computador, TV reiniciada, os dois no mesmo Wi-Fi."; exit 1; }

echo "2/4 · Assinando com o perfil \"$PERFIL\"…"
"$TIZEN" package -t wgt -s "$PERFIL" -o "$SAIDA" -- "$SAIDA/app"
# Sem espaços nem parênteses no nome, para a instalação não tropeçar.
mv "$(ls "$SAIDA"/*.wgt | head -1)" "$SAIDA/bosque.wgt"

echo "3/4 · Instalando na TV…"
"$TIZEN" install -n bosque.wgt -t "$ALVO" -- "$SAIDA"

echo "4/4 · Abrindo na TV…"
"$TIZEN" run -p BosqueTv01.Bosque -t "$ALVO" || echo "    (abra pela lista de apps da TV)"
echo "Pronto. O app se chama O Bosque dos Pequenos Amigos."
