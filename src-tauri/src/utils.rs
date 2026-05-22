use crate::models::PayloadEncoding;
use anyhow::{anyhow, Result};

pub fn bytes_to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{:02X}", byte)).collect::<Vec<_>>().join(" ")
}

pub fn bytes_to_ascii(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|byte| if byte.is_ascii_graphic() || *byte == b' ' { *byte as char } else { '.' })
        .collect()
}

pub fn decode_payload(value: &str, encoding: PayloadEncoding) -> Result<Vec<u8>> {
    match encoding {
        PayloadEncoding::Ascii => Ok(value.as_bytes().to_vec()),
        PayloadEncoding::Hex => {
            let compact: String = value.chars().filter(|ch| !ch.is_whitespace()).collect();
            if compact.len() % 2 != 0 {
                return Err(anyhow!("Hex payload must contain an even number of digits"));
            }
            compact
                .as_bytes()
                .chunks(2)
                .map(|chunk| {
                    let pair = std::str::from_utf8(chunk)?;
                    u8::from_str_radix(pair, 16).map_err(Into::into)
                })
                .collect()
        }
    }
}
