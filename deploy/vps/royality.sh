#!/bin/bash
# Installe Royality sur un serveur (systemd, x86_64), puis le tient à jour tout seul. En root. Voir README.md.
#
#   royality.sh install [--url https://site.fr/royality] [--port 8791]   première installation, ou changement de réglages
#   royality.sh update [--now]     installe la dernière version publiée ; attend que personne ne joue, sauf --now
#   royality.sh status             ce qui tourne
#   royality.sh admin …            gestion des comptes (list, reset "Pseudo", backup fichier…)
#   royality.sh uninstall          retire tout, sauf les comptes des joueurs
#   ROYALITY_FROM=/dossier         prend le paquet (royality.tar.gz, version.txt) dans un dossier au lieu de GitHub
#
# Il ne touche pas au serveur web : voir nginx.conf à côté.
set -Eeuo pipefail
umask 022
export LC_ALL=C.UTF-8 PATH=/usr/sbin:/usr/bin:/sbin:/bin

readonly BASE=/opt/royality DATA=/var/lib/royality BACKUPS=/var/lib/royality-sauvegardes ENV=/etc/royality.env
readonly TOOL=/usr/local/sbin/royality UNITS=/etc/systemd/system
readonly GITHUB=https://github.com/loicdelaunay/Royality/releases/latest/download
readonly MARK='# Écrit par deploy/vps/royality.sh, qui réécrira ce fichier.'

tmp=''
trap '[[ -z $tmp ]] || rm -rf -- "$tmp"' EXIT
say() { printf '%s\n' "$*"; }
fail() { printf '✗ %s\n' "$*" >&2; exit 1; }
setting() { sed -n "s/^$1=//p" "$ENV" 2> /dev/null | tail -n 1; }
health() { curl -fsS --noproxy '*' --max-time 3 "http://127.0.0.1:$(setting PORT)/api/health" 2> /dev/null; }
field() { sed -n "s/.*\"$1\":\"\{0,1\}\([^,\"}]*\).*/\1/p"; }
current() { [[ -L $BASE/actuel ]] && basename "$(readlink "$BASE/actuel")" || true; }
healthy() { local _; for _ in {1..60}; do [[ $(health | field version) == "$1" ]] && return 0; sleep 0.5; done; return 1; }
fetch() {
  if [[ -n ${ROYALITY_FROM:-} ]]; then cp -- "$ROYALITY_FROM/$1" "$2"
  else curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 20 --max-time 900 --retry 2 --max-filesize 400000000 -o "$2" "$GITHUB/$1"; fi
}

write_units() {
  cat > "$UNITS/royality.service" << END
$MARK
[Unit]
Description=Royality (jeu, salons, relais et comptes)
After=network-online.target
Wants=network-online.target

[Service]
User=royality
Group=royality
WorkingDirectory=$BASE/actuel
EnvironmentFile=$ENV
ExecStart=$BASE/actuel/node dist-server/index.js
Restart=always
RestartSec=2
TimeoutStopSec=15
StateDirectory=royality
StateDirectoryMode=0700
UMask=0077
MemoryMax=512M
TasksMax=128
CPUWeight=50
LimitNOFILE=8192
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectProc=invisible
ProtectClock=yes
ProtectHostname=yes
ProtectKernelLogs=yes
ProtectKernelModules=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK
RestrictNamespaces=yes
RestrictRealtime=yes
RestrictSUIDSGID=yes
LockPersonality=yes
SystemCallArchitectures=native

[Install]
WantedBy=multi-user.target
END
  cat > "$UNITS/royality-maj.service" << END
$MARK
[Unit]
Description=Mise à jour de Royality
After=network-online.target

[Service]
Type=oneshot
ExecStart=$TOOL update
Nice=10
END
  cat > "$UNITS/royality-maj.timer" << END
$MARK
[Unit]
Description=Cherche une nouvelle version de Royality

[Timer]
OnBootSec=3min
OnUnitActiveSec=2min
AccuracySec=20s

[Install]
WantedBy=timers.target
END
  cat > "$UNITS/royality-sauvegarde.service" << END
$MARK
[Unit]
Description=Sauvegarde des comptes de Royality

[Service]
Type=oneshot
ExecStart=$TOOL sauvegarde
END
  cat > "$UNITS/royality-sauvegarde.timer" << END
$MARK
[Unit]
Description=Sauvegarde quotidienne des comptes de Royality

[Timer]
OnCalendar=*-*-* 04:17
Persistent=true

[Install]
WantedBy=timers.target
END
  systemctl daemon-reload
}

admin() { (cd "$BASE/actuel" && runuser -u royality -- env DATA_DIR="$DATA" ./node dist-server/admin.js "$@"); }
# Sept jours de copies, lisibles de root seulement. La base est écrite par une copie cohérente, serveur allumé.
backup() {
  [[ -f $BASE/actuel/node ]] && compgen -G "$DATA/*" > /dev/null || return 0
  mkdir -p -m 700 "$BACKUPS"
  local f; f=$BACKUPS/comptes-$(date +%F-%H%M%S).db
  (umask 077; admin backup - > "$f.part") || { rm -f -- "$f.part"; return 1; }
  mv -- "$f.part" "$f"
  find "$BACKUPS" -maxdepth 1 -name 'comptes-*.db' -mtime +6 -delete
}

update() {
  local now=${1:-} v sum arch old players
  tmp=$(mktemp -d "$BASE/.maj.XXXXXX")
  fetch version.txt "$tmp/version.txt" || { say 'Aucune version publiée joignable pour le moment.'; return 0; }
  read -r v sum arch < "$tmp/version.txt" || true
  [[ $v =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $sum =~ ^[0-9a-f]{64}$ ]] || fail 'version.txt est illisible.'
  [[ $arch == "$(uname -m)" ]] || fail "Paquet prévu pour $arch, cette machine est en $(uname -m)."
  old=$(current)
  [[ $v != "$old" ]] || return 0
  # Une version qui n'a pas démarré n'est réessayée qu'un jour plus tard, ou si son paquet a changé.
  if [[ $now != --now && -n $(find "$BASE/refus" -name "$sum" -mmin -1440 2> /dev/null) ]]; then return 0; fi
  # Jamais en pleine partie : on reviendra dans deux minutes.
  players=$(health | field players || true)
  if [[ $now != --now ]] && ((${players:-0} > 0)); then say "Version $v prête ; $players joueur(s) relié(s), j'attends."; return 0; fi
  fetch royality.tar.gz "$tmp/p.tar.gz" || fail 'Le paquet ne se télécharge pas.'
  [[ $(sha256sum < "$tmp/p.tar.gz") == "$sum  -" ]] || fail 'Paquet abîmé ou en cours de publication : empreinte différente.'
  tar -C "$tmp" --no-same-owner -xzf "$tmp/p.tar.gz"
  [[ -x $tmp/royality/node && -f $tmp/royality/dist/index.html && -f $tmp/royality/dist-server/index.js ]] || fail 'Paquet incomplet.'
  backup || fail 'La sauvegarde des comptes a échoué : je ne change rien.'
  mkdir -p "$BASE/versions"
  rm -rf -- "$BASE/versions/$v"
  chmod -R u=rwX,go=rX "$tmp/royality"
  mv -- "$tmp/royality" "$BASE/versions/$v"
  point "$v"
  if ! { systemctl restart royality && healthy "$v"; }; then
    journalctl -u royality -n 15 -o cat --no-pager >&2 || true
    mkdir -p "$BASE/refus"; touch "$BASE/refus/$sum"
    if [[ -n $old ]]; then
      point "$old"; systemctl restart royality || true
      healthy "$old" && fail "La version $v ne démarre pas : la $old est de retour."
      fail "La version $v ne démarre pas, et la $old ne repart pas non plus : journalctl -u royality"
    fi
    fail "La version $v ne démarre pas : journalctl -u royality"
  fi
  # On garde la précédente, au cas où.
  local d; for d in "$BASE"/versions/*; do [[ $(basename "$d") == "$v" || $(basename "$d") == "$old" ]] || rm -rf -- "$d"; done
  say "✓ Royality $v est en ligne${old:+ (avant : $old)}."
}
point() { ln -sfn "versions/$1" "$BASE/actuel.neuf" && mv -fT -- "$BASE/actuel.neuf" "$BASE/actuel"; }

install_all() {
  local url='' port='' p
  while (($#)); do case $1 in --url) url=${2:?}; shift 2 ;; --port) port=${2:?}; shift 2 ;; *) fail "Option inconnue : $1" ;; esac; done
  [[ -d /run/systemd/system ]] || fail 'Il me faut systemd.'
  for p in "$UNITS/royality.service" "$TOOL"; do [[ ! -e $p ]] || grep -qF -e "$MARK" -e 'deploy/vps/royality.sh' "$p" || fail "$p existe déjà et ne vient pas de moi : je n'y touche pas."; done
  if [[ ! -f $ENV ]]; then
    [[ $url =~ ^https?://[^/]+ ]] || fail "Précisez l'adresse du jeu : --url https://site.fr/royality"
    [[ ! -e $BASE ]] || fail "$BASE existe déjà et ne vient pas de moi : je n'y touche pas."
    port=${port:-8791}
    [[ -z $(ss -ltnH "sport = :$port") ]] || fail "Le port $port est déjà pris : choisissez-en un autre avec --port."
    [[ -z $(ss -lunH 'sport = :3478') ]] || say 'Le port UDP 3478 est déjà pris : changez STUN_PORT dans /etc/royality.env.'
    cat > "$ENV" << END
# Réglages de Royality ; après un changement : systemctl restart royality. Liste complète : docs/DEPLOIEMENT.md
NODE_ENV=production
HOST=127.0.0.1
PORT=$port
PUBLIC_URL=$url
TRUST_PROXY=1
STUN_PORT=3478
DATA_DIR=$DATA
END
  else
    if [[ -n $url ]]; then sed -i "s|^PUBLIC_URL=.*|PUBLIC_URL=$url|" "$ENV"; fi
    if [[ -n $port ]]; then sed -i "s|^PORT=.*|PORT=$port|" "$ENV"; fi
  fi
  id royality > /dev/null 2>&1 || useradd --system --home-dir "$BASE" --no-create-home --shell /usr/sbin/nologin royality
  mkdir -p "$BASE"
  # Copie fixe : une nouvelle version du jeu ne change jamais l'outil qui tourne en root.
  [[ $(readlink -f "$0") == "$TOOL" ]] || install -m 755 -- "$0" "$TOOL"
  write_units
  if [[ -n $(current) ]]; then systemctl restart royality; else update --now; [[ -n $(current) ]] || fail 'Rien à installer : aucune version publiée.'; fi
  systemctl enable --quiet royality
  systemctl enable --quiet --now royality-maj.timer royality-sauvegarde.timer
  status
}
status() {
  say "Version : $(current)   Service : $(systemctl is-active royality || true)   Mise à jour : $(systemctl is-active royality-maj.timer || true)"
  say "État : $(health || echo 'pas de réponse')"
}
uninstall() {
  systemctl disable --quiet --now royality-maj.timer royality-sauvegarde.timer royality 2> /dev/null || true
  rm -f -- "$UNITS"/royality{,-maj,-sauvegarde}.service "$UNITS"/royality-{maj,sauvegarde}.timer "$TOOL" "$ENV"
  rm -rf -- "$BASE"
  systemctl daemon-reload
  say "✓ Désinstallé. Les comptes restent dans $DATA et $BACKUPS."
}

main() {
  local action=${1:-}; shift || true
  ((EUID == 0)) || fail "À lancer en root : sudo $0 $action"
  case $action in status) status; return ;; admin) admin "$@"; return ;; esac
  exec 9> /run/lock/royality
  flock -w 5 9 || fail 'Une autre opération est en cours.'
  case $action in
    install) install_all "$@" ;;
    update) update "$@" ;;
    sauvegarde) backup ;;
    uninstall) uninstall ;;
    *) sed -n '4,9s/^# *//p' "$0"; exit 2 ;;
  esac
}
main "$@"
