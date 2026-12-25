# Requires eosio.cdt (or the XPR CDT build) on PATH.
CONTRACT = getawaypot

all: $(CONTRACT).wasm

$(CONTRACT).wasm: src/$(CONTRACT).cpp include/$(CONTRACT).hpp
	cdt-cpp -abigen -o $(CONTRACT).wasm src/$(CONTRACT).cpp -I include -I .

clean:
	rm -f $(CONTRACT).wasm $(CONTRACT).abi
