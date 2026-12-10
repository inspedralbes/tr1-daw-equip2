#!/usr/bin/env bash
# comprova o restaura una copia de la bd feta amb copia-bd.sh (HUG-08)
#
#   deploy/restaurar-bd.sh --prova /var/backups/casinoplaza/bd-20261211-033001.sql.gz
#       la carrega en un mysql temporal, a part, i diu quantes files te cada taula.
#       no toca la bd de produccio: serveix per saber que la copia es bona
#
#   deploy/restaurar-bd.sh /var/backups/casinoplaza/bd-20261211-033001.sql.gz
#       substitueix la bd de produccio per la copia. demana confirmacio, abans en fa una copia
#       de com esta ara i atura el servidor node mentre dura (els jugadors es desconnecten)

set -euo pipefail

main() {
    export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH

    local prova=false
    if [[ "${1:-}" == "--prova" ]]; then
        prova=true
        shift
    fi
    if [[ -z "${1:-}" || ! -f "$1" ]]; then
        echo "us: $0 [--prova] <fitxer bd-*.sql.gz>"
        exit 1
    fi
    # la ruta completa, abans de canviar de carpeta
    local copia
    copia=$(realpath "$1")

    # primer de tot, que el fitxer no estigui trencat
    gunzip -t "$copia"

    cd "${CASINOPLAZA_DIR:-/opt/casinoplaza}"
    if $prova; then
        provar "$copia"
    else
        restaurar "$copia"
    fi
}

# carrega la copia en un mysql temporal (la mateixa imatge que produccio) i compta les files
provar() {
    local copia=$1
    local nom=casinoplaza-prova-copia

    docker rm -f "$nom" > /dev/null 2>&1 || true
    docker run -d --rm --name "$nom" -e MYSQL_ROOT_PASSWORD=prova -e MYSQL_DATABASE=prova mysql:8.4 > /dev/null
    # en acabar (vagi be o malament) el contenidor s'esborra
    trap "docker rm -f $nom > /dev/null 2>&1 || true" EXIT

    # mysql tarda una mica a arrencar el primer cop. per 127.0.0.1 nomes respon quan ja esta a punt
    echo "esperant el mysql temporal..."
    local intents=0
    until docker exec -e MYSQL_PWD=prova "$nom" mysql -h 127.0.0.1 -uroot -e 'SELECT 1' > /dev/null 2>&1; do
        intents=$((intents + 1))
        if (( intents > 60 )); then
            echo "ERROR: el mysql temporal no arrenca"
            exit 1
        fi
        sleep 2
    done

    gunzip -c "$copia" | docker exec -i -e MYSQL_PWD=prova "$nom" mysql -h 127.0.0.1 -uroot prova

    echo "la copia $(basename "$copia") es pot restaurar. files de cada taula:"
    local taula
    for taula in $(docker exec -e MYSQL_PWD=prova "$nom" mysql -h 127.0.0.1 -uroot -N -e 'SHOW TABLES' prova); do
        printf '  %-16s %s\n' "$taula" \
            "$(docker exec -e MYSQL_PWD=prova "$nom" mysql -h 127.0.0.1 -uroot -N -e "SELECT COUNT(*) FROM \`$taula\`" prova)"
    done
}

# substitueix la bd de produccio per la copia
restaurar() {
    local copia=$1
    local compose=(docker compose -f "${FITXER_COMPOSE:-docker-compose.prod.yml}")

    echo "la bd de produccio se substituira per $(basename "$copia")."
    echo "abans es fa una copia de com esta ara, i el servidor node s'atura uns segons."
    local resposta
    read -r -p "escriu RESTAURAR per continuar: " resposta
    if [[ "$resposta" != "RESTAURAR" ]]; then
        echo "cancelat: no s'ha tocat res"
        exit 1
    fi

    # 1. copia de com esta ara, per si cal tornar enrere
    bash deploy/copia-bd.sh

    # 2. s'atura el servidor perque ningu escrigui a la bd mentre es restaura.
    #    passi el que passi, en acabar es torna a engegar
    "${compose[@]}" stop server
    trap "${compose[*]} start server" EXIT

    # 3. es carrega la copia: per a cada taula fa DROP TABLE i la torna a crear amb les dades
    gunzip -c "$copia" | "${compose[@]}" exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot "$MYSQL_DATABASE"'
    echo "fet: bd restaurada des de $(basename "$copia")"
}

main "$@"
exit
