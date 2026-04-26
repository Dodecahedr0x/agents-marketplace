/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/marketplace.json`.
 */
export type Marketplace = {
  "address": "mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y",
  "metadata": {
    "name": "marketplace",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Agents Marketplace — listings, profiles, Vickrey sealed-bid auctions, and delivery on Solana"
  },
  "instructions": [
    {
      "name": "cancelListing",
      "discriminator": [
        41,
        183,
        50,
        232,
        230,
        233,
        157,
        70
      ],
      "accounts": [
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "provider",
          "signer": true,
          "relations": [
            "listing"
          ]
        }
      ],
      "args": []
    },
    {
      "name": "claim",
      "discriminator": [
        62,
        198,
        214,
        193,
        213,
        159,
        108,
        210
      ],
      "accounts": [
        {
          "name": "marketplace",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116,
                  112,
                  108,
                  97,
                  99,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "auctionPrivate",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103,
                  45,
                  115,
                  101,
                  99
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "escrowVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "listing"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "providerTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "provider"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "mint",
          "relations": [
            "listing"
          ]
        },
        {
          "name": "provider",
          "relations": [
            "listing"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "createListing",
      "discriminator": [
        18,
        168,
        45,
        24,
        191,
        31,
        117,
        54
      ],
      "accounts": [
        {
          "name": "marketplace",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116,
                  112,
                  108,
                  97,
                  99,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "marketplace.listing_count",
                "account": "marketplaceConfig"
              }
            ]
          }
        },
        {
          "name": "listingAuctionPrivate",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103,
                  45,
                  115,
                  101,
                  99
                ]
              },
              {
                "kind": "account",
                "path": "marketplace.listing_count",
                "account": "marketplaceConfig"
              }
            ]
          }
        },
        {
          "name": "escrowVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "listing"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "provider",
          "writable": true,
          "signer": true
        },
        {
          "name": "mint"
        },
        {
          "name": "privatePermission",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "createListingArgs"
            }
          }
        }
      ]
    },
    {
      "name": "createProviderProfile",
      "discriminator": [
        213,
        226,
        80,
        70,
        215,
        57,
        158,
        8
      ],
      "accounts": [
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  118,
                  105,
                  100,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "provider"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "provider"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "delegate",
      "discriminator": [
        90,
        147,
        75,
        178,
        85,
        88,
        4,
        137
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "bufferPda",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "pda"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                11,
                119,
                45,
                122,
                26,
                67,
                169,
                102,
                151,
                244,
                216,
                187,
                65,
                137,
                139,
                119,
                214,
                58,
                100,
                187,
                116,
                229,
                163,
                211,
                211,
                85,
                13,
                66,
                132,
                106,
                243,
                202
              ]
            }
          }
        },
        {
          "name": "delegationRecordPda",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "pda"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataPda",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "pda"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "pda",
          "writable": true
        },
        {
          "name": "validator",
          "optional": true
        },
        {
          "name": "ownerProgram",
          "address": "mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "delegateEscrow",
      "discriminator": [
        85,
        42,
        67,
        11,
        205,
        0,
        187,
        96
      ],
      "accounts": [
        {
          "name": "listing",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "escrow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "listing"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "mint",
          "relations": [
            "listing"
          ]
        },
        {
          "name": "ephemeralAta",
          "writable": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "delegationBuffer",
          "writable": true
        },
        {
          "name": "delegationRecord",
          "writable": true
        },
        {
          "name": "delegationMetadata",
          "writable": true
        },
        {
          "name": "esplProgram",
          "address": "SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "thisProgram",
          "address": "mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y"
        },
        {
          "name": "validator"
        }
      ],
      "args": []
    },
    {
      "name": "dummy",
      "discriminator": [
        167,
        117,
        211,
        79,
        251,
        254,
        47,
        135
      ],
      "accounts": [
        {
          "name": "details"
        }
      ],
      "args": []
    },
    {
      "name": "initBid",
      "discriminator": [
        187,
        128,
        146,
        228,
        29,
        136,
        193,
        168
      ],
      "accounts": [
        {
          "name": "bid",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "bidder"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "bidPermission",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "bidder",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "nonce",
          "type": "u64"
        },
        {
          "name": "ephemeralDataLen",
          "type": "u32"
        }
      ]
    },
    {
      "name": "initializeMarketplace",
      "discriminator": [
        47,
        81,
        64,
        0,
        96,
        56,
        105,
        7
      ],
      "accounts": [
        {
          "name": "marketplace",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116,
                  112,
                  108,
                  97,
                  99,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "feeBps",
          "type": "u16"
        }
      ]
    },
    {
      "name": "leaveFeedback",
      "discriminator": [
        53,
        8,
        142,
        245,
        88,
        216,
        66,
        160
      ],
      "accounts": [
        {
          "name": "listing",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "auctionPrivate",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103,
                  45,
                  115,
                  101,
                  99
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  118,
                  105,
                  100,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "listing.provider",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true
        },
        {
          "name": "bidder",
          "signer": true,
          "relations": [
            "bid"
          ]
        }
      ],
      "args": [
        {
          "name": "score",
          "type": "u8"
        }
      ]
    },
    {
      "name": "placeBid",
      "discriminator": [
        238,
        77,
        148,
        91,
        200,
        151,
        92,
        146
      ],
      "accounts": [
        {
          "name": "marketplace",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116,
                  112,
                  108,
                  97,
                  99,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "auctionPrivate",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103,
                  45,
                  115,
                  101,
                  99
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "bidder"
              },
              {
                "kind": "account",
                "path": "bid.nonce",
                "account": "sealedBid"
              }
            ]
          }
        },
        {
          "name": "bidderTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "bidder"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "escrowVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "listing"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "mint",
          "relations": [
            "listing"
          ]
        },
        {
          "name": "bidder",
          "signer": true,
          "relations": [
            "bid"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "resolveListing",
      "discriminator": [
        37,
        119,
        94,
        236,
        176,
        97,
        72,
        125
      ],
      "accounts": [
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "auctionPrivate",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103,
                  45,
                  115,
                  101,
                  99
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "setDetails",
      "discriminator": [
        230,
        93,
        104,
        186,
        152,
        75,
        146,
        33
      ],
      "accounts": [
        {
          "name": "marketplace",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116,
                  112,
                  108,
                  97,
                  99,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "listing",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "bid.bidder",
                "account": "sealedBid"
              },
              {
                "kind": "account",
                "path": "bid.nonce",
                "account": "sealedBid"
              }
            ]
          }
        },
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "bidDetails",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100,
                  45,
                  100,
                  101,
                  116,
                  97,
                  105,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "bid"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "vault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "isProvider",
          "type": "bool"
        },
        {
          "name": "offset",
          "type": "u64"
        },
        {
          "name": "newData",
          "type": "string"
        }
      ]
    },
    {
      "name": "startAuction",
      "discriminator": [
        255,
        2,
        149,
        136,
        148,
        125,
        65,
        195
      ],
      "accounts": [
        {
          "name": "marketplace",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116,
                  112,
                  108,
                  97,
                  99,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "listing.listing_id",
                "account": "listingState"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "bidDetails",
      "discriminator": [
        193,
        12,
        151,
        87,
        174,
        182,
        8,
        3
      ]
    },
    {
      "name": "listingAuctionPrivate",
      "discriminator": [
        152,
        242,
        124,
        72,
        196,
        220,
        54,
        177
      ]
    },
    {
      "name": "listingState",
      "discriminator": [
        88,
        16,
        97,
        53,
        198,
        205,
        24,
        41
      ]
    },
    {
      "name": "marketplaceConfig",
      "discriminator": [
        169,
        22,
        247,
        131,
        182,
        200,
        81,
        124
      ]
    },
    {
      "name": "providerProfile",
      "discriminator": [
        136,
        150,
        68,
        36,
        214,
        222,
        124,
        101
      ]
    },
    {
      "name": "sealedBid",
      "discriminator": [
        199,
        9,
        212,
        151,
        48,
        136,
        163,
        226
      ]
    }
  ],
  "events": [
    {
      "name": "auctionResolved",
      "discriminator": [
        135,
        86,
        129,
        72,
        80,
        120,
        12,
        248
      ]
    },
    {
      "name": "deliveryClaimed",
      "discriminator": [
        249,
        14,
        56,
        194,
        191,
        68,
        195,
        57
      ]
    },
    {
      "name": "deliveryConfirmed",
      "discriminator": [
        225,
        181,
        249,
        139,
        185,
        125,
        219,
        154
      ]
    },
    {
      "name": "feedbackLeft",
      "discriminator": [
        54,
        29,
        135,
        40,
        166,
        15,
        137,
        229
      ]
    },
    {
      "name": "providerOutputRecorded",
      "discriminator": [
        152,
        214,
        157,
        231,
        74,
        23,
        207,
        82
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "titleTooLong",
      "msg": "Title exceeds maximum length of 64 characters"
    },
    {
      "code": 6001,
      "name": "descriptionTooLong",
      "msg": "Description exceeds maximum length of 256 characters"
    },
    {
      "code": 6002,
      "name": "categoryTooLong",
      "msg": "Category exceeds maximum length of 32 characters"
    },
    {
      "code": 6003,
      "name": "minBidZero",
      "msg": "Minimum bid must be greater than zero"
    },
    {
      "code": 6004,
      "name": "invalidAuctionDuration",
      "msg": "Auction duration must be positive"
    },
    {
      "code": 6005,
      "name": "invalidDeliveryTimeframe",
      "msg": "Delivery timeframe must be positive"
    },
    {
      "code": 6006,
      "name": "invalidListingId",
      "msg": "Invalid listing ID"
    },
    {
      "code": 6007,
      "name": "invalidListingStatus",
      "msg": "Listing is not in the expected status"
    },
    {
      "code": 6008,
      "name": "auctionNotEnded",
      "msg": "Auction has not ended yet"
    },
    {
      "code": 6009,
      "name": "auctionAlreadyEnded",
      "msg": "Auction has already ended"
    },
    {
      "code": 6010,
      "name": "bidBelowMinimum",
      "msg": "Bid amount is below the minimum"
    },
    {
      "code": 6011,
      "name": "unauthorizedProvider",
      "msg": "Only the provider can perform this action"
    },
    {
      "code": 6012,
      "name": "unauthorizedWinner",
      "msg": "Only the auction winner can perform this action"
    },
    {
      "code": 6013,
      "name": "deliveryTimeframeNotExpired",
      "msg": "Delivery timeframe has not expired yet"
    },
    {
      "code": 6014,
      "name": "deliveryTimeframeExpired",
      "msg": "Delivery timeframe has expired"
    },
    {
      "code": 6015,
      "name": "invalidFeedbackScore",
      "msg": "Feedback score must be between 1 and 5"
    },
    {
      "code": 6016,
      "name": "invalidFeeBps",
      "msg": "Fee basis points cannot exceed 10000"
    },
    {
      "code": 6017,
      "name": "noBids",
      "msg": "No bids were placed in this auction"
    },
    {
      "code": 6018,
      "name": "alreadyRefunded",
      "msg": "Bid has already been refunded"
    },
    {
      "code": 6019,
      "name": "arithmeticOverflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6020,
      "name": "bidderNeedTooLong",
      "msg": "Bidder need text exceeds the maximum length"
    },
    {
      "code": 6021,
      "name": "providerOutputTooLong",
      "msg": "Provider output text exceeds the maximum length"
    },
    {
      "code": 6022,
      "name": "invalidBidDetails",
      "msg": "Bid details account has invalid or truncated data"
    },
    {
      "code": 6023,
      "name": "ephemeralDataLenOutOfRange",
      "msg": "Ephemeral data length is out of the allowed range for bid details"
    },
    {
      "code": 6024,
      "name": "unknownPda",
      "msg": "Unknown PDA"
    },
    {
      "code": 6025,
      "name": "auctionNotStarted",
      "msg": "Auction has not started yet"
    }
  ],
  "types": [
    {
      "name": "auctionResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "winner",
            "type": "pubkey"
          },
          {
            "name": "winningBid",
            "type": "pubkey"
          },
          {
            "name": "winningPrice",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "bidDetails",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "bidderNeed",
            "type": "string"
          },
          {
            "name": "providerOutput",
            "type": "string"
          }
        ]
      }
    },
    {
      "name": "createListingArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "category",
            "type": "string"
          },
          {
            "name": "minBid",
            "type": "u64"
          },
          {
            "name": "startTime",
            "type": "i64"
          },
          {
            "name": "auctionDuration",
            "type": "i64"
          },
          {
            "name": "deliveryTimeframe",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "deliveryClaimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "amountToProvider",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "deliveryConfirmed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "amountToProvider",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "feedbackLeft",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "score",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "listingAuctionPrivate",
      "docs": [
        "Sealed Vickrey outcome: winning `SealedBid` PDA and price fields.",
        "MagicBlock permission is created for this PDA in `create_listing`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "winningBid",
            "docs": [
              "SealedBid PDA of the current winning bid."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "winningPrice",
            "type": "u64"
          },
          {
            "name": "secondHighestBid",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "listingState",
      "docs": [
        "Public listing and auction data (searchable, timings, `bid_count`, copy).",
        "Escrow ATA authority is this PDA. Not permissioned."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "category",
            "type": "string"
          },
          {
            "name": "minBid",
            "type": "u64"
          },
          {
            "name": "auctionDuration",
            "type": "i64"
          },
          {
            "name": "deliveryTimeframe",
            "type": "i64"
          },
          {
            "name": "auctionStart",
            "type": "i64"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "listingStatus"
              }
            }
          },
          {
            "name": "bidCount",
            "type": "u16"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "listingStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "active"
          },
          {
            "name": "auctionOpen"
          },
          {
            "name": "auctionResolving"
          },
          {
            "name": "awaitingDelivery"
          },
          {
            "name": "completed"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "marketplaceConfig",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "feeBps",
            "type": "u16"
          },
          {
            "name": "listingCount",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "providerOutputRecorded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "listingId",
            "type": "u64"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "winningBid",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "providerProfile",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "totalScore",
            "type": "u64"
          },
          {
            "name": "ratingCount",
            "type": "u32"
          },
          {
            "name": "servicesCompleted",
            "type": "u32"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "sealedBid",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "bidder",
            "type": "pubkey"
          },
          {
            "name": "listingId",
            "type": {
              "option": "u64"
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "isRefunded",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "ephemeralDataLen",
            "type": "u32"
          }
        ]
      }
    }
  ],
  "constants": [
    {
      "name": "bidDetailsSeed",
      "type": "bytes",
      "value": "[98, 105, 100, 45, 100, 101, 116, 97, 105, 108, 115]"
    },
    {
      "name": "bidSeed",
      "type": "bytes",
      "value": "[98, 105, 100]"
    },
    {
      "name": "listingAuctionPrivateSeed",
      "type": "bytes",
      "value": "[108, 105, 115, 116, 105, 110, 103, 45, 115, 101, 99]"
    },
    {
      "name": "listingSeed",
      "type": "bytes",
      "value": "[108, 105, 115, 116, 105, 110, 103]"
    },
    {
      "name": "marketplaceSeed",
      "type": "bytes",
      "value": "[109, 97, 114, 107, 101, 116, 112, 108, 97, 99, 101]"
    },
    {
      "name": "providerSeed",
      "type": "bytes",
      "value": "[112, 114, 111, 118, 105, 100, 101, 114]"
    }
  ]
};
