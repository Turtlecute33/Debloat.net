#!/usr/bin/env bash

readonly MAX_ATTEMPTS=3
readonly RETRY_DELAY_IN_SECONDS=30

main() {
  local install_command
  if ! install_command=$(get_install_command); then
    fatal_error 'Could not find available command to install'
  fi
  if ! run_with_retries "$install_command"; then
    fatal_error "Failed to install ImageMagick. Command: ${install_command}"
  fi
  echo 'ImageMagick installation completed successfully'
}

get_install_command() {
  case "$OSTYPE" in
    darwin*)
      ensure_command_exists 'brew'
      echo 'brew install imagemagick'
      ;;
    linux-gnu*)
      if is_ubuntu; then
        ensure_command_exists 'apt-get'
        # The package lists of the runner image are weeks old and can name versions that the mirror
        # already removed, so update them first.
        echo 'sudo apt-get update && sudo apt-get install --yes imagemagick'
      else
        fatal_error 'Unsupported Linux distribution'
      fi
      ;;
    msys*|cygwin*)
      ensure_command_exists 'choco'
      echo 'choco install --yes --no-progress imagemagick'
      ;;
    *)
      fatal_error "Unsupported operating system: $OSTYPE"
      ;;
  esac
}

# Package servers throttle the shared addresses of CI machines from time to time.
run_with_retries() {
  local -r command="$1"
  local attempt
  for ((attempt = 1; attempt <= MAX_ATTEMPTS; attempt++)); do
    if eval "$command"; then
      return 0
    fi
    >&2 echo "Attempt ${attempt}/${MAX_ATTEMPTS} failed: ${command}"
    if ((attempt < MAX_ATTEMPTS)); then
      sleep "$RETRY_DELAY_IN_SECONDS"
    fi
  done
  return 1
}

ensure_command_exists() {
  local -r command="$1"
  if ! command -v "$command" >/dev/null 2>&1; then
    fatal_error "Command missing: $command"
  fi
}

fatal_error() {
  local -r error_message="$1"
  >&2 echo "❌ $error_message"
  exit 1
}

is_ubuntu() {
  [ -f /etc/os-release ] && grep -qi 'ubuntu' /etc/os-release
}

main
