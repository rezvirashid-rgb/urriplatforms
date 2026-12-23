#!/bin/bash
# Prepares a new Ubuntu server for urriplatforms.com. Run as root, from the folder that holds this file:
#   bash setup.sh
# It is safe to run again, for example after compose.yml or urri has changed.
set -Eeuo pipefail
umask 022
export PATH=/usr/sbin:/usr/bin:/sbin:/bin DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
readonly ETC=/etc/urri VAR=/var/lib/urri OPT=/opt/urri ADMIN=urriadmin DEPLOY=urrideploy
cd "$(dirname "$(readlink -f "$0")")"
say() { printf '\n== %s\n' "$*"; }
die() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }
trap 'printf "\nStopped at line %s. Nothing after it was done. It is safe to run this again.\n" $LINENO >&2' ERR

# ---- look before touching anything ----
[ "$(id -u)" = 0 ] || die "please run this as root: sudo bash setup.sh"
. /etc/os-release
[[ $ID = ubuntu && $VERSION_ID = 24.04 ]] || die "this is written and tested for Ubuntu 24.04 LTS. This server has $PRETTY_NAME."
for f in urri compose.yml urri-backup.service urri-backup.timer; do [ -f $f ] || die "$f is missing. Copy the whole deploy folder to the server."; done
if [ ! -f $OPT/compose.yml ]; then
  busy=$(ss -Hltnp '( sport = :80 or sport = :443 )' | sed -nE 's/.*users:\(\("([^"]+)".*/\1/p' | sort -u | paste -sd' ')
  [ -z "$busy" ] || die "this server already runs a website ($busy). Nothing was changed. This set-up needs a server of its own."
  if command -v docker >/dev/null && [ -n "$(docker ps -aq 2>/dev/null)" ]; then
    docker ps -a --format '  {{.Names}} ({{.Image}})'; die "this server already runs the containers above. Nothing was changed. This set-up needs a server of its own."
  fi
fi

say "1 of 6: updates and programs"
apt-get update -q
apt-get -y -q -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold upgrade
# Docker comes from Ubuntu itself, so the automatic security updates cover it too.
apt-get install -y -q --no-install-recommends ufw unattended-upgrades docker.io docker-compose-v2 docker-buildx restic sqlite3 curl ca-certificates openssh-server iproute2
timedatectl set-timezone Etc/UTC || true

say "2 of 6: automatic security updates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF
# 22:30 UTC is half past four in the morning in Dhaka
cat > /etc/apt/apt.conf.d/52urri <<'CONF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "22:30";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
CONF
systemctl enable -q --now apt-daily.timer apt-daily-upgrade.timer

say "3 of 6: accounts"
id $ADMIN &>/dev/null || adduser --disabled-password --gecos 'Urri Platforms administrator' $ADMIN
usermod -aG sudo $ADMIN
home=/home/$ADMIN
install -d -m 700 -o $ADMIN -g $ADMIN $home/.ssh
if [ ! -s $home/.ssh/authorized_keys ]; then
  keys=$(grep -E '^(ssh-ed25519|ecdsa-sha2-|ssh-rsa|sk-)' /root/.ssh/authorized_keys 2>/dev/null || true)
  if [ -z "$keys" ]; then
    printf '\nPaste your PUBLIC SSH key (one line, starts with ssh-ed25519). How to make one: README.md, step 1.\n'
    read -r -p 'Public key: ' keys </dev/tty
  fi
  ssh-keygen -l -f - <<<"$keys" >/dev/null 2>&1 || die "that is not a public SSH key"
  install -m 600 -o $ADMIN -g $ADMIN /dev/null $home/.ssh/authorized_keys
  printf '%s\n' "$keys" > $home/.ssh/authorized_keys
fi
if [ "$(passwd -S $ADMIN | cut -d' ' -f2)" != P ]; then
  printf '\nChoose a password for %s. It is only asked for after sudo, never for logging in. Keep it in your password manager.\n' $ADMIN
  until passwd $ADMIN </dev/tty; do :; done
fi
# The account GitHub uses. It can start one command and nothing else.
id $DEPLOY &>/dev/null || useradd --system --home-dir /var/lib/$DEPLOY --shell /bin/sh $DEPLOY
install -d -m 755 -o root -g root /var/lib/$DEPLOY
printf '%s ALL=(root) NOPASSWD: /usr/local/sbin/urri receive\n' $DEPLOY > /etc/sudoers.d/urri.new
visudo -cqf /etc/sudoers.d/urri.new && chmod 440 /etc/sudoers.d/urri.new && mv /etc/sudoers.d/urri.new /etc/sudoers.d/urri

say "4 of 6: firewall"
# Every port SSH might be reached on: from its settings, from what is listening, and from this very connection.
install -d -m 755 /run/sshd # missing until the first login on a fresh server, and sshd refuses to answer without it
ports=$({ sshd -T | sed -n 's/^port //p'; systemctl show ssh.socket -p Listen --value | sed -nE 's/.*:([0-9]+) \(Stream\).*/\1/p'; awk '{print $4}' <<<"${SSH_CONNECTION:-}"; } | grep -E '^[0-9]+$' | sort -un)
[ -n "$ports" ] || die "the SSH port could not be found. The firewall was left alone, so you are not locked out."
for p in $ports; do ufw limit "$p/tcp" >/dev/null; done
ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw allow 443/udp >/dev/null
ufw default deny incoming >/dev/null
ufw --force enable

say "5 of 6: Docker"
if [ ! -f /etc/docker/daemon.json ]; then
  mkdir -p /etc/docker
  printf '%s\n' '{ "log-driver": "local", "log-opts": { "max-size": "10m", "max-file": "3" }, "live-restore": true, "no-new-privileges": true }' > /etc/docker/daemon.json
  systemctl restart docker
fi
systemctl enable -q --now docker

say "6 of 6: the website's own files"
install -d -m 700 $ETC
install -d -m 755 $OPT
install -d -m 711 $VAR
install -d -m 700 -o 10001 -g 10001 $VAR/data
install -d -m 700 -o 10002 -g 10002 $VAR/caddy
[ -f $ETC/hubspot_token ] || install -m 400 -o 10001 -g 10001 /dev/null $ETC/hubspot_token
install -m 644 compose.yml $OPT/compose.yml
install -m 755 urri /usr/local/sbin/urri
install -m 644 urri-backup.service urri-backup.timer /etc/systemd/system/
systemctl daemon-reload

say "Ready. This is how it looks now:"
/usr/local/sbin/urri status
[ -f /etc/ssh/sshd_config.d/00-urri.conf ] || cat <<TXT

Next: keep this window open. In a second window, log in as $ADMIN with your key:

  ssh $ADMIN@$(ip -4 route get 1.1.1.1 | sed -nE 's/.* src ([0-9.]+).*/\1/p')

Then go on with step 3 in README.md.
TXT
