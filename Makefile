INSTALL_PATH=~/.local/share/FoundryVTT/Data/modules/morby-active-effects

.PHONY: compress install lint test test-watch coverage check

lint:
	npx eslint src/ --config .eslintrc.json

test:
	npx vitest run

test-watch:
	npx vitest

coverage:
	npx vitest run --coverage

check: lint test

compress:
	cd src/ && zip -r module.zip * && mv module.zip ../

install: compress
	rm -rf $(INSTALL_PATH)
	mkdir $(INSTALL_PATH)
	unzip module.zip -d $(INSTALL_PATH)