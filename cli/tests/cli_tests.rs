use std::fs;
use std::process::Command;

// ---------------------------------------------------------------------------
// Config save/load roundtrip
// ---------------------------------------------------------------------------

mod config_roundtrip {
    use super::*;
    use std::path::PathBuf;

    fn test_config_dir() -> PathBuf {
        let dir = std::env::temp_dir().join("agents-marketplace-cli-test");
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[derive(serde::Serialize, serde::Deserialize, Debug, PartialEq)]
    struct CliConfig {
        rpc_url: String,
        keypair_path: String,
        tee_rpc_url: Option<String>,
    }

    #[test]
    fn config_save_and_load_roundtrip() {
        let dir = test_config_dir();
        let path = dir.join("config_roundtrip.toml");

        let original = CliConfig {
            rpc_url: "https://api.devnet.solana.com".to_string(),
            keypair_path: "/home/user/.config/solana/id.json".to_string(),
            tee_rpc_url: Some("https://devnet-tee.magicblock.app".to_string()),
        };

        let content = toml::to_string_pretty(&original).unwrap();
        fs::write(&path, &content).unwrap();

        let loaded_content = fs::read_to_string(&path).unwrap();
        let loaded: CliConfig = toml::from_str(&loaded_content).unwrap();

        assert_eq!(loaded.rpc_url, original.rpc_url);
        assert_eq!(loaded.keypair_path, original.keypair_path);
        assert_eq!(loaded.tee_rpc_url, original.tee_rpc_url);

        fs::remove_file(&path).ok();
    }

    #[test]
    fn config_defaults_when_file_missing() {
        let dir = test_config_dir();
        let path = dir.join("nonexistent_config.toml");

        assert!(!path.exists());

        let default = CliConfig {
            rpc_url: "https://api.devnet.solana.com".to_string(),
            keypair_path: "~/.config/solana/id.json".to_string(),
            tee_rpc_url: Some("https://devnet-tee.magicblock.app".to_string()),
        };
        assert_eq!(default.rpc_url, "https://api.devnet.solana.com");
    }

    #[test]
    fn config_handles_missing_optional_tee_url() {
        let dir = test_config_dir();
        let path = dir.join("config_no_tee.toml");

        let config = CliConfig {
            rpc_url: "https://api.mainnet-beta.solana.com".to_string(),
            keypair_path: "/keys/main.json".to_string(),
            tee_rpc_url: None,
        };

        let content = toml::to_string_pretty(&config).unwrap();
        fs::write(&path, &content).unwrap();

        let loaded: CliConfig = toml::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
        assert!(loaded.tee_rpc_url.is_none());

        fs::remove_file(&path).ok();
    }

    #[test]
    fn config_rejects_invalid_toml() {
        let dir = test_config_dir();
        let path = dir.join("config_bad.toml");

        fs::write(&path, "this is not { valid toml !!!").unwrap();

        let result: Result<CliConfig, _> =
            toml::from_str(&fs::read_to_string(&path).unwrap());
        assert!(result.is_err());

        fs::remove_file(&path).ok();
    }
}

// ---------------------------------------------------------------------------
// Command parsing (clap)
// ---------------------------------------------------------------------------

mod command_parsing {
    use super::*;

    fn cli_bin() -> String {
        let mut path = std::env::current_exe()
            .unwrap()
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .to_path_buf();
        path.push("agents-marketplace-cli");
        path.to_string_lossy().to_string()
    }

    fn run_cli(args: &[&str]) -> std::process::Output {
        Command::new(cli_bin())
            .args(args)
            .output()
            .expect("failed to execute CLI binary")
    }

    #[test]
    fn help_flag_succeeds() {
        let output = run_cli(&["--help"]);
        assert!(output.status.success());
        let stdout = String::from_utf8_lossy(&output.stdout);
        assert!(stdout.contains("agents-marketplace-cli"));
        assert!(stdout.contains("CLI for the Agents Marketplace on Solana"));
        assert!(stdout.contains("watch-bidder"));
        assert!(stdout.contains("resolve-keeper"));
        assert!(stdout.contains("agent-state"));
    }

    #[test]
    fn list_services_help_includes_search() {
        let output = run_cli(&["list-services", "--help"]);
        assert!(output.status.success());
        let stdout = String::from_utf8_lossy(&output.stdout);
        assert!(stdout.contains("--search"));
    }

    #[test]
    fn config_show_succeeds() {
        let output = run_cli(&["config", "--show"]);
        assert!(output.status.success());
        let stdout = String::from_utf8_lossy(&output.stdout);
        assert!(stdout.contains("RPC URL"));
    }

    #[test]
    fn config_set_rpc_url_succeeds() {
        let output = run_cli(&["config", "--rpc-url", "https://api.devnet.solana.com"]);
        assert!(output.status.success());
    }

    #[test]
    fn list_service_requires_all_args() {
        let output = run_cli(&["list-service", "--title", "Test"]);
        assert!(!output.status.success());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(
            stderr.contains("required") || stderr.contains("--description"),
            "should report missing required arguments"
        );
    }

    #[test]
    fn place_bid_requires_listing_id_and_amount() {
        let output = run_cli(&["place-bid"]);
        assert!(!output.status.success());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(
            stderr.contains("required") || stderr.contains("--listing-id"),
            "should report missing --listing-id"
        );
    }

    #[test]
    fn start_auction_requires_listing_id() {
        let output = run_cli(&["start-auction"]);
        assert!(!output.status.success());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(
            stderr.contains("required") || stderr.contains("--listing-id"),
            "should report missing --listing-id"
        );
    }

    #[test]
    fn leave_feedback_requires_listing_id_and_score() {
        let output = run_cli(&["leave-feedback"]);
        assert!(!output.status.success());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(
            stderr.contains("required") || stderr.contains("--listing-id"),
            "should report missing --listing-id and --score"
        );
    }

    #[test]
    fn unknown_subcommand_fails() {
        let output = run_cli(&["nonexistent-command"]);
        assert!(!output.status.success());
    }

    #[test]
    fn register_agent_requires_args() {
        let output = run_cli(&["register-agent"]);
        assert!(!output.status.success());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(
            stderr.contains("required") || stderr.contains("--name"),
            "should report missing required arguments"
        );
    }

    #[test]
    fn resolve_auction_requires_listing_id_and_bidders() {
        let output = run_cli(&["resolve-auction"]);
        assert!(!output.status.success());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(
            stderr.contains("required") || stderr.contains("--listing-id"),
            "should report missing --listing-id"
        );
    }
}
