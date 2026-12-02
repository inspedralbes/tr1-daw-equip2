#!/bin/sh
# copia el certificat de let's encrypt perque el pugui llegir coturn (HUG-07)
#
# coturn corre amb l'usuari nobody i no pot llegir /etc/letsencrypt (nomes hi entra root).
# certbot l'executa sol cada cop que renova un certificat (/etc/letsencrypt/renewal-hooks/deploy).
# el primer cop s'executa a ma: /opt/casinoplaza/deploy/coturn/certificat.sh
set -eu

DOMINI=g2.daw.inspedralbes.cat
ORIGEN=${RENEWED_LINEAGE:-/etc/letsencrypt/live/$DOMINI}
DESTI=/etc/casinoplaza/coturn

# certbot avisa de qualsevol certificat renovat: nomes ens interessa el nostre
if [ "$ORIGEN" != "/etc/letsencrypt/live/$DOMINI" ]; then
  exit 0
fi

# 65534 i 65533 son nobody i nogroup dins de la imatge de coturn
mkdir -p "$DESTI"
install -m 644 -o 65534 -g 65533 "$ORIGEN/fullchain.pem" "$DESTI/fullchain.pem"
install -m 600 -o 65534 -g 65533 "$ORIGEN/privkey.pem" "$DESTI/privkey.pem"
echo "certificat copiat a $DESTI"

# coturn nomes llegeix el certificat en arrencar: si ja funciona, es reinicia
cd /opt/casinoplaza
if docker compose -f docker-compose.prod.yml ps --status running --services | grep -qx coturn; then
  docker compose -f docker-compose.prod.yml restart coturn
fi
