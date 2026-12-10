#!/usr/bin/env bash
# copia de seguretat de la bd i de les fotos de perfil de produccio (HUG-08)
#
# la fa el cron cada nit (deploy/cron/casinoplaza-copia) i desplegar.sh abans de cada desplegament.
# tambe es pot fer a ma al servidor:   /opt/casinoplaza/deploy/copia-bd.sh
#
# deixa les copies a /var/backups/casinoplaza i esborra les de fa mes de 7 dies.
# per comprovar-ne o restaurar-ne una: deploy/restaurar-bd.sh (doc/desplegament.md)

set -euo pipefail

main() {
    export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH

    # les variables nomes son per provar-lo fora del servidor (la ci les fa servir)
    cd "${CASINOPLAZA_DIR:-/opt/casinoplaza}"
    local carpeta=${CARPETA_COPIES:-/var/backups/casinoplaza}
    local dies=${DIES_COPIES:-7}
    local compose=(docker compose -f "${FITXER_COMPOSE:-docker-compose.prod.yml}")

    local data
    data=$(date +%Y%m%d-%H%M%S)
    local bd="$carpeta/bd-$data.sql.gz"
    local fotos="$carpeta/fotos-$data.tar.gz"

    # les copies porten els hashos de les contrasenyes: nomes les pot llegir root
    umask 077
    mkdir -p "$carpeta"
    # si alguna cosa falla a mitges, que no quedin fitxers a mig fer
    trap "rm -f '$bd.tmp' '$fotos.tmp'" EXIT

    # 1. la bd. --single-transaction per no bloquejar les taules mentre la gent juga.
    #    la contrasenya la llegeix el contenidor (MYSQL_PWD): no surt per pantalla ni als logs
    "${compose[@]}" exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction "$MYSQL_DATABASE"' \
        | gzip > "$bd.tmp"

    # si el dump s'ha tallat, l'ultima linia no es la de "Dump completed"
    if ! gunzip -c "$bd.tmp" | tail -n 1 | grep -q 'Dump completed'; then
        echo "$(date '+%Y-%m-%d %H:%M:%S') ERROR: la copia de la bd ha quedat incompleta"
        exit 1
    fi
    mv "$bd.tmp" "$bd"

    # 2. les fotos de perfil (el volum uploads del servidor node)
    "${compose[@]}" exec -T server tar czf - -C /app uploads > "$fotos.tmp"
    mv "$fotos.tmp" "$fotos"

    # 3. s'esborren les copies de fa mes de 7 dies (nomes les d'aquest script)
    find "$carpeta" -maxdepth 1 -type f \( -name 'bd-*.sql.gz' -o -name 'fotos-*.tar.gz' \) -mtime +"$dies" -delete

    echo "$(date '+%Y-%m-%d %H:%M:%S') copia feta: $(basename "$bd") ($(du -h "$bd" | cut -f1)), $(basename "$fotos") ($(du -h "$fotos" | cut -f1))"
}

main "$@"
exit
