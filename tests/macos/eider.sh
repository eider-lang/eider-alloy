# Sourced by the tests here, with `here` and `T` set: the Eider that the workflow has built.
# There is no `eider` for macOS yet: this stands for it.
export EIDER_TOOLCHAIN="$here/target/eider-lang" ALLOY_OUT="$here/target"
mkdir -p "$T/bin"
cat > "$T/bin/eider" <<'S'
#!/bin/sh
tool=$1; shift
case $tool in
  eiderc) exec "$EIDER_TOOLCHAIN/scripts/ei" "$@" ;;
  eider-pkg) exec "$EIDER_TOOLCHAIN/scripts/eider-pkg" "$@" ;;
esac
echo "eider: no $tool here" >&2; exit 1
S
chmod +x "$T/bin/eider"
PATH=$T/bin:$PATH; export PATH
