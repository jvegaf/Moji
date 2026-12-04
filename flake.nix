{
  description = "Moji Next: development shell with Node.js, pnpm, just and git";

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
    };
}
