{
  description = "Moji Next: desktop package built from the published AppImage, and a development shell with Node.js, pnpm, just and git";

  # The 26.05 stable branch still supports x86_64-darwin, which unstable has dropped.
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs =
    { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forEachSystem = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});

      # Only this system gets the package: the release publishes a Linux x86_64 AppImage and no
      # Linux binary for another architecture, so the package is absent there instead of emulated.
      packageSystems = [ "x86_64-linux" ];

      # The package reuses the AppImage published for the `version` in package.json, so bumping a
      # release only means updating the hash below: the URL follows the version.
      version = (builtins.fromJSON (builtins.readFile ./package.json)).version;
      appImageUrl =
        "https://github.com/jvegaf/Moji/releases/download/v${version}/Moji-Next-${version}-x86_64.AppImage";
      appImageHash = "sha256-bmVa9TB9KMWdEqHYxYnKHdK2TMs40BGVFRJtBAG+eSQ=";
    in
    {
      devShells = forEachSystem (pkgs: {
        default = pkgs.mkShell {
          # pnpm 11 is required because pnpm-workspace.yaml uses the pnpm 11 `allowBuilds:` key.
          packages = with pkgs; [
            nodejs_22
            pnpm_11
            just
            git
          ];
          # Development environment only: `pnpm install` still downloads the Electron binary
          # through scripts/install-electron-binary.cjs, so this is not a hermetic packaging path.
          shellHook = ''
            echo "Moji Next dev shell: node $(node --version), pnpm $(pnpm --version), $(just --version)"
          '';
        };
      });

      # Repackaging the published AppImage instead of building from source keeps the consumer
      # free of any build: no Node, no pnpm install, no Electron download.
      packages = nixpkgs.lib.genAttrs packageSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          # The AppImage's own .desktop runs `AppRun`, which does not exist in this package, so the
          # entry is generated with the installed executable instead of copied.
          desktopItem = pkgs.makeDesktopItem {
            name = "moji-next";
            desktopName = "Moji Next";
            comment = "Markdown viewer and editor with split preview, outline navigation, and PDF, HTML and PNG export";
            exec = "moji-next %U";
            icon = "moji-next";
            startupWMClass = "moji-next";
            mimeTypes = [
              "text/markdown"
              "text/plain"
            ];
            categories = [ "Office" ];
            keywords = [
              "Markdown"
              "Editor"
              "Viewer"
              "Documents"
              "Notes"
            ];
          };
        in
        rec {
          moji-next = pkgs.appimageTools.wrapType2 {
            pname = "moji-next";
            inherit version;
            src = pkgs.fetchurl {
              url = appImageUrl;
              hash = appImageHash;
            };
            # The wrapper only installs `bin/moji-next`; the desktop integration lives outside the
            # AppImage, so it is installed here from the repository sources.
            extraInstallCommands = ''
              install -Dm644 ${desktopItem}/share/applications/moji-next.desktop \
                $out/share/applications/moji-next.desktop
              install -Dm644 ${./build/metainfo/dev.jvegaf.mojinext.metainfo.xml} \
                $out/share/metainfo/dev.jvegaf.mojinext.metainfo.xml
              for icon in ${./build/next/icons}/*.png; do
                size="$(basename "$icon" .png)"
                install -Dm644 "$icon" "$out/share/icons/hicolor/$size/apps/moji-next.png"
              done
            '';
            meta = {
              description = "Moji Next: Markdown viewer and editor with split preview, outline navigation, and PDF, HTML and PNG export";
              homepage = "https://github.com/jvegaf/Moji";
              license = pkgs.lib.licenses.mit;
              platforms = [ "x86_64-linux" ];
              mainProgram = "moji-next";
            };
          };
          default = moji-next;
        }
      );

      apps = nixpkgs.lib.genAttrs packageSystems (system: {
        default = {
          type = "app";
          program = "${self.packages.${system}.default}/bin/moji-next";
          meta.description = "Run the installed Moji Next desktop app";
        };
      });

      # Guarded so a consumer on a system without the package still evaluates the overlay.
      # Each fallback exists for a different `prev`: `stdenv.hostPlatform.system` is the path
      # nixpkgs 26.05 provides (forcing `prev.system` there recurses), `system` is all a
      # hand-built `prev` without `stdenv` exposes, and `null` makes a `prev` with neither add
      # nothing instead of erroring.
      overlays.default =
        _final: prev:
        let
          system = prev.stdenv.hostPlatform.system or prev.system or null;
        in
        nixpkgs.lib.optionalAttrs (system != null && builtins.elem system packageSystems) {
          moji-next = self.packages.${system}.moji-next;
        };
    };
}
