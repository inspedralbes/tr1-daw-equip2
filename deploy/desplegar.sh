#!/usr/bin/env bash
# desplega a produccio l'ultima versio de main (HUG-10)
#
# l'executa github actions per ssh quan hi ha una versio nova a main (.github/workflows/desplegar.yml),
# pero tambe es pot fer a ma al servidor:   /opt/casinoplaza/deploy/desplegar.sh
#
# tot va dins de main() perque el git pull pot canviar aquest mateix fitxer mentre s'executa
# i bash el llegeix a trossos. aixi el llegeix sencer abans de comencar.

set -euo pipefail

main() {
    export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
    cd /opt/casinoplaza

    local registre=/var/log/casinoplaza-desplegaments.log
    local nginx_conf=/etc/nginx/sites-available/casinoplaza

    # mai dos desplegaments alhora (p. ex. un d'actions i un a ma)
    exec 9> /var/lock/casinoplaza-desplegar.lock
    if ! flock -n 9; then
        echo "ja hi ha un desplegament en marxa"
        exit 1
    fi

    # qui l'ha demanat: si ve d'actions, arriba el commit que ha passat la ci
    local origen="a ma"
    if [[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^[0-9a-f]{7,40}$ ]]; then
        origen="github actions (ci de ${SSH_ORIGINAL_COMMAND:0:7})"
    fi

    # a produccio nomes hi va main
    git fetch --tags origin
    git switch -q main
    git merge --ff-only origin/main

    local versio
    versio=$(git describe --tags --always)
    echo "desplegant $versio ($origen)"

    # copia de la bd abans de desplegar, per si la versio nova la fa malbe (HUG-08).
    # si no es pot fer (p. ex. amb els contenidors aturats) s'avisa i es desplega igualment
    if ! bash deploy/copia-bd.sh >> /var/log/casinoplaza-copies.log 2>&1; then
        echo "avis: no s'ha pogut fer la copia de la bd (mira /var/log/casinoplaza-copies.log)"
    fi

    # --wait espera que tots els contenidors estiguin healthy. si algun no hi arriba, l'script falla
    docker compose -f docker-compose.prod.yml up -d --build --wait --wait-timeout 300
    docker image prune -f > /dev/null

    # el cron de les copies de cada nit (HUG-08): si el del repo ha canviat, es copia.
    # cron llegeix els fitxers nous de /etc/cron.d sol, no cal reiniciar-lo
    if ! cmp -s deploy/cron/casinoplaza-copia /etc/cron.d/casinoplaza-copia; then
        echo "el cron de les copies ha canviat, s'actualitza"
        install -m 644 deploy/cron/casinoplaza-copia /etc/cron.d/casinoplaza-copia
    fi

    # si la configuracio de nginx del repo ha canviat, es copia. si te errors es torna a la d'abans
    if ! cmp -s deploy/nginx/casinoplaza.conf "$nginx_conf"; then
        echo "la configuracio de nginx ha canviat, s'actualitza"
        cp "$nginx_conf" /root/casinoplaza.bak
        cp deploy/nginx/casinoplaza.conf "$nginx_conf"
        if nginx -t; then
            systemctl reload nginx
        else
            echo "la configuracio nova de nginx te errors, es torna a la d'abans"
            cp /root/casinoplaza.bak "$nginx_conf"
            exit 1
        fi
    fi

    echo "$(date '+%Y-%m-%d %H:%M:%S') $versio $(git rev-parse --short HEAD) $origen" >> "$registre"
    echo "fet: $versio desplegada"
}

main "$@"
exit
