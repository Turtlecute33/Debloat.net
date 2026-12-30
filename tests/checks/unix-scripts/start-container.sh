#!/usr/bin/env bash
# Starts a Linux distribution in a container that behaves like an installed system: systemd is running, and an
# ordinary user with administrator rights exists. Then runs the given command in it as that user.
# Usage: start-container.sh <image> <command> [arguments]

set -o errexit -o nounset -o pipefail

readonly image="$1"
shift
readonly container='unix-script-check'
node_directory="$(dirname "$(dirname "$(command -v node)")")"

docker rm --force "$container" >/dev/null 2>&1 || true
docker run --name "$container-setup" "$image" sh -c '
  set -e
  if command -v apt-get; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update
    apt-get install --yes systemd systemd-sysv dbus dbus-user-session sudo curl ca-certificates python3 kmod procps \
      dconf-cli gsettings-desktop-schemas libglib2.0-bin network-manager avahi-daemon popularity-contest libkf6config-bin
  elif command -v dnf; then
    dnf install --assumeyes systemd dbus-daemon sudo curl python3 kmod procps-ng dconf gsettings-desktop-schemas glib2 \
      NetworkManager avahi abrt findutils which hostname libatomic kf6-kconfig
  elif command -v pacman; then
    pacman -Syu --noconfirm --needed gcc-libs systemd dbus dbus-broker-units sudo curl python kmod procps-ng dconf gsettings-desktop-schemas glib2 \
      networkmanager avahi pkgstats which kconfig
  else
    zypper --non-interactive install systemd dbus-1 sudo curl python3 kmod procps dconf gsettings-desktop-schemas glib2-tools \
      NetworkManager avahi findutils which gawk libatomic1 kf6-kconfig
  fi
  useradd --create-home --shell /bin/bash tester
  mkdir -p /etc/sudoers.d
  echo "tester ALL=(ALL:ALL) NOPASSWD: ALL" > /etc/sudoers.d/tester
  chmod 440 /etc/sudoers.d/tester
' >/tmp/container-setup.log 2>&1 || { tail -30 /tmp/container-setup.log; exit 1; }
docker commit "$container-setup" "$container-image" >/dev/null
docker rm "$container-setup" >/dev/null
docker run --detach --privileged --cgroupns=host --name "$container" \
  --volume /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp:exec \
  --volume "$node_directory:/opt/node:ro" --volume "$PWD:/work" \
  "$container-image" /sbin/init >/dev/null
# `systemctl` answers before the message bus that `loginctl` needs
for _ in $(seq 60); do
  docker exec "$container" loginctl enable-linger tester >/dev/null 2>&1 && break
  sleep 1
done
docker exec "$container" loginctl enable-linger tester || {
  docker exec "$container" systemctl status dbus.socket dbus.service systemd-logind.service --no-pager || true
  exit 1
}
sleep 3
user_id="$(docker exec "$container" id -u tester)"
chmod -R a+rwX "$PWD"
docker exec --user tester --workdir /work --env HOME=/home/tester --env USER=tester --env GITHUB_ACTIONS \
  --env XDG_RUNTIME_DIR="/run/user/$user_id" --env DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$user_id/bus" \
  --env PATH=/opt/node/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
  "$container" "$@"
