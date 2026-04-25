mod common;

use common::*;
use solana_instruction::Instruction;
use solana_signer::Signer;
use solana_transaction::Transaction;

#[test]
fn rejects_initialize_when_fee_bps_above_10000() {
    let (mut svm, payer) = setup_svm();
    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    let (mkt_pda, _) = marketplace_pda();

    let mut args = Vec::new();
    args.extend_from_slice(&10_001u16.to_le_bytes());

    let ix = Instruction {
        program_id: program_id(),
        accounts: vec![
            solana_instruction::AccountMeta::new(mkt_pda, false),
            solana_instruction::AccountMeta::new_readonly(usdc_mint, false),
            solana_instruction::AccountMeta::new(payer.pubkey(), true),
            solana_instruction::AccountMeta::new_readonly(system_program::ID, false),
        ],
        data: ix_data("initialize_marketplace", &args),
    };

    let tx = Transaction::new_signed_with_payer(
        &[ix],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    );
    assert!(svm.send_transaction(tx).is_err());
}
