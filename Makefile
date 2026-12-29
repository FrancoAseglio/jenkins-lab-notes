# Shortcuts for this repository. `make` alone lists them.
# From inside a lab folder: `make -C .. gitea`.

.DEFAULT_GOAL := help
.PHONY: help gitea cleanup quiz

# No "Entering directory" lines, so the output can go through a pipe.
MAKEFLAGS += --no-print-directory

help:
	@echo "make gitea     create the Gitea user and the repo items (Gitea must be running)"
	@echo "make cleanup   remove everything the labs created, and Docker's build cache"
	@echo "make quiz      open the interactive quiz in your browser"

gitea:
	@./lab-env/gitea-init.sh

cleanup:
	@./lab-env/cleanup.sh

quiz:
	@xdg-open quiz/index.html 2>/dev/null || open quiz/index.html 2>/dev/null || echo "Open quiz/index.html in a browser"
