INSTALL_PATH=~/.local/share/FoundryVTT/Data/modules/morby-active-effects
MODULE_VERSION := $(shell python3 -c "import json; print(json.load(open('src/module.json'))['version'])")
RELEASE_TAG := v$(MODULE_VERSION)

.PHONY: compress install lint test test-watch coverage check clean release

lint:
	npm run lint

test:
	npx vitest run

test-watch:
	npx vitest

coverage:
	npx vitest run --coverage

check: lint test

clean:
	rm -f module.zip

compress:
	cd src/ && zip -r module.zip * && mv module.zip ../

install: compress
	rm -rf $(INSTALL_PATH)
	mkdir $(INSTALL_PATH)
	unzip module.zip -d $(INSTALL_PATH)

release:
	@echo "Releasing Morby Active Effects $(MODULE_VERSION) as $(RELEASE_TAG)"
	@test -z "$$(git status --porcelain)" || { echo "Working tree is dirty; commit before releasing."; exit 1; }
	@if git rev-parse -q --verify "refs/tags/$(RELEASE_TAG)" >/dev/null; then echo "Tag $(RELEASE_TAG) already exists."; exit 1; fi
	@git tag -a "$(RELEASE_TAG)" -m "Morby Active Effects $(MODULE_VERSION)"
	@git push origin "$(RELEASE_TAG)"
	@echo "Pushed $(RELEASE_TAG); CI will create the release with module.zip and module.json."
