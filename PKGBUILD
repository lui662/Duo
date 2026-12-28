pkgname=duo-whatsapp
pkgver=0.1.0
pkgrel=1
pkgdesc="Multi-account WhatsApp Web manager for Linux"
arch=('x86_64')
url="https://github.com/lui662/Duo"
license=('MIT')
depends=(
  'gtk3'
  'gst-plugins-base-libs'
  'gst-plugins-good'
  'libappindicator'
  'webkit2gtk-4.1'
)
makedepends=('nodejs' 'npm')
source=()
sha256sums=()

build() {
  cd "$startdir"
  npm ci
  npm run build
  cargo build --manifest-path src-tauri/Cargo.toml --release --locked
}

package() {
  cd "$startdir"

  install -Dm755 target/release/whatsapp-linux "$pkgdir/usr/bin/whatsapp-linux"
  install -Dm644 src-tauri/icons/icon.png \
    "$pkgdir/usr/share/icons/hicolor/128x128/apps/whatsapp-linux.png"
  install -Dm644 LICENSE "$pkgdir/usr/share/licenses/$pkgname/LICENSE"

  install -Dm644 /dev/stdin "$pkgdir/usr/share/applications/whatsapp-linux.desktop" <<'EOF'
[Desktop Entry]
Name=WhatsApp Linux
Comment=Manage multiple WhatsApp Web accounts
Exec=whatsapp-linux
Icon=whatsapp-linux
Terminal=false
Type=Application
Categories=Network;InstantMessaging;
EOF
}
