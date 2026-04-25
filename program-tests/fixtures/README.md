# LiteSVM test fixtures

Rust integration tests load BPF programs from this directory. Artifacts are **not** committed (`*.so` is gitignored).

## SPL Token (`spl_token_program.so`)

`create_listing` and other flows may CPI into **Associated Token 7.x**, which calls newer token interfaces. LiteSVM’s bundled SPL Token is too old; load the live program:

```bash
cd program-tests
mkdir -p fixtures
solana program dump TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA fixtures/spl_token_program.so --url https://api.mainnet-beta.solana.com
```

## SPL Associated Token Account (`spl_associated_token_account.so`)

Anchor 0.32 + `spl-associated-token-account` 7.x expects behavior that LiteSVM’s bundled ATA does not provide. Dump the live program:

```bash
solana program dump ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL fixtures/spl_associated_token_account.so --url https://api.mainnet-beta.solana.com
```

## Permission Program (`permission_program.so`)

`init_bid` and **`create_listing`** CPI into the MagicBlock **Permission Program** (listing permission at create time, bid permission at `init_bid`). LiteSVM needs the real executable.

Generate from **devnet** (program id matches `ephemeral-rollups-sdk`):

```bash
cd program-tests
mkdir -p fixtures
solana program dump ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1 fixtures/permission_program.so --url https://api.devnet.solana.com
```

Then from the repository root:

```bash
anchor build
cargo test --manifest-path program-tests/Cargo.toml
```

If devnet returns an error (program missing or cluster mismatch), use the same command against the cluster where that program id is deployed.
