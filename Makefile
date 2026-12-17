VERSION := $(shell node -p "require('./dsh/plugin/package.json').tongzhouSkillsVersion")
ARCHIVE := .cache/skills-$(VERSION).zip
SOURCE := https://ly-open-assets.oss-cn-shenzhen.aliyuncs.com/mcp-gateway/releases/codex/tongzhou-fin-research-expert-$(VERSION)-codex-plugin.zip

.PHONY: build check

build: $(ARCHIVE)
	python3 dsh/build.py "$(ARCHIVE)"

$(ARCHIVE):
	mkdir -p .cache
	curl --fail --show-error --silent --location --proto '=https' --proto-redir '=https' --output "$@.part" "$(SOURCE)"
	mv "$@.part" "$@"

check: build
	node --test tests/plugin.test.mjs
	python3 tests/check_bundle.py
