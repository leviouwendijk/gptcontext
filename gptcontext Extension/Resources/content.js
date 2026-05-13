(() => {
    "use strict";

    const settings = Object.freeze({
        keepLastTurns: 4,
        exportLastTurns: 40
    });

    const keepLastTurns = settings.keepLastTurns;
    const exportLastTurns = settings.exportLastTurns;
    const prunedAttribute = "data-gptcontext-pruned";
    const panelId = "gptcontext-panel";
    const exportBlockPattern = /BEGIN_CHATGPT_TAIL_EXPORT[\s\S]*?END_CHATGPT_TAIL_EXPORT/g;

    if (window.__gptcontextStop) {
        window.__gptcontextStop();
    }

    let pruneScheduled = false;
    let positionFrame = null;
    let positionRefreshTimer = null;

    function uniqueElements(elements) {
        return Array.from(new Set(elements));
    }

    function getLikelyTurnContainer(messageElement) {
        const testIdContainer = messageElement.closest('[data-testid^="conversation-turn-"]');

        if (testIdContainer instanceof HTMLElement) {
            return testIdContainer;
        }

        const article = messageElement.closest("article");

        if (article instanceof HTMLElement) {
            return article;
        }

        let current = messageElement;

        for (let depth = 0; depth < 7; depth += 1) {
            if (!(current.parentElement instanceof HTMLElement)) {
                break;
            }

            current = current.parentElement;

            const roleCount = current.querySelectorAll("[data-message-author-role]").length;

            if (roleCount === 1) {
                return current;
            }
        }

        return messageElement;
    }

    function getRoleElement(turn) {
        return turn.querySelector("[data-message-author-role]");
    }

    function getTurnRole(turn) {
        const roleElement = getRoleElement(turn);

        if (!(roleElement instanceof HTMLElement)) {
            return "unknown";
        }

        return roleElement.getAttribute("data-message-author-role") || "unknown";
    }

    function getConversationTurns() {
        const roleElements = Array
            .from(document.querySelectorAll("[data-message-author-role]"))
            .filter((element) => element instanceof HTMLElement);

        return uniqueElements(roleElements.map(getLikelyTurnContainer));
    }

    function hideTurn(turn) {
        if (turn.getAttribute(prunedAttribute) === "true") {
            return;
        }

        turn.setAttribute(prunedAttribute, "true");
        turn.style.display = "none";
    }

    function restoreTurn(turn) {
        if (turn.getAttribute(prunedAttribute) !== "true") {
            return;
        }

        turn.removeAttribute(prunedAttribute);
        turn.style.display = "";
    }

    function pruneOldTurns() {
        const turns = getConversationTurns();
        const firstVisibleIndex = Math.max(0, turns.length - keepLastTurns);

        turns.forEach((turn, index) => {
            if (index < firstVisibleIndex) {
                hideTurn(turn);
            } else {
                restoreTurn(turn);
            }
        });

        updatePanel(turns.length);
    }

    function schedulePrune() {
        if (pruneScheduled) {
            return;
        }

        pruneScheduled = true;

        window.requestAnimationFrame(() => {
            pruneScheduled = false;
            pruneOldTurns();
        });
    }

    function cleanExportText(text) {
        return text
            .replace(exportBlockPattern, "[previous gptcontext export removed]")
            .replace(/\n{4,}/g, "\n\n\n")
            .trim();
    }

    function buildExportText() {
        const turns = getConversationTurns();
        const exportedTurns = turns.slice(Math.max(0, turns.length - exportLastTurns));
        const exportedAt = new Date().toISOString();

        const parts = [
            "BEGIN_CHATGPT_TAIL_EXPORT",
            `Exported at: ${exportedAt}`,
            `Page: ${window.location.href}`,
            `Visible trimmer keeps last: ${keepLastTurns} turns`,
            `Export requested max messages: ${exportLastTurns}`,
            `Export included messages: ${exportedTurns.length}`,
            "",
            exportedTurns.map((turn, index) => {
                const role = getTurnRole(turn).toUpperCase();
                // const text = cleanExportText(turn.innerText || "");
                const text = cleanExportText(turn.textContent || turn.innerText || "");

                return [
                    `--- ${index + 1}/${exportedTurns.length} | ${role} ---`,
                    "",
                    text
                ].join("\n");
            }).join("\n\n"),
            "",
            "END_CHATGPT_TAIL_EXPORT",
            ""
        ];

        return parts.join("\n");
    }

    function downloadExport() {
        const text = buildExportText();
        const blob = new Blob([text], {
            type: "text/plain;charset=utf-8"
        });

        const timestamp = new Date()
            .toISOString()
            .replace(/[:.]/g, "-");

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `chatgpt-tail-export-${timestamp}.txt`;
        link.style.display = "none";

        document.documentElement.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);
    }

    function updatePanel(turnCount) {
        const status = document.querySelector(`#${panelId} [data-gptcontext-status]`);

        if (!(status instanceof HTMLElement)) {
            return;
        }

        status.textContent = `${turnCount} turns, keeping ${keepLastTurns}`;
    }

    function isVisibleElement(element) {
        const rect = element.getBoundingClientRect();

        return (
            rect.width > 0 &&
            rect.height > 0 &&
            rect.bottom > 0 &&
            rect.right > 0 &&
            rect.top < window.innerHeight &&
            rect.left < window.innerWidth
        );
    }

    function isLikelyTopRightShareButton(element) {
        const rect = element.getBoundingClientRect();
        const text = (element.innerText || "").trim().toLowerCase();
        const ariaLabel = (element.getAttribute("aria-label") || "").trim().toLowerCase();
        const title = (element.getAttribute("title") || "").trim().toLowerCase();

        const hasShareLabel = (
            text === "share" ||
            ariaLabel === "share" ||
            title === "share"
        );

        const isInTopBar = (
            rect.top >= 0 &&
            rect.top <= 180 &&
            rect.left >= window.innerWidth * 0.45
        );

        return hasShareLabel && isInTopBar;
    }

    function getShareButtonAnchor() {
        const candidates = Array
            .from(document.querySelectorAll("button, a"))
            .filter((element) => element instanceof HTMLElement)
            .filter(isVisibleElement)
            .filter(isLikelyTopRightShareButton);

        if (candidates.length === 0) {
            return null;
        }

        return candidates
            .map((element) => ({
                element,
                rect: element.getBoundingClientRect()
            }))
            .sort((a, b) => {
                if (a.rect.top !== b.rect.top) {
                    return a.rect.top - b.rect.top;
                }

                return b.rect.left - a.rect.left;
            })[0].element;
    }

    function clampNumber(value, minimum, maximum) {
        return Math.min(Math.max(value, minimum), maximum);
    }

    function updatePanelPosition() {
        const panel = document.getElementById(panelId);

        if (!(panel instanceof HTMLElement)) {
            return;
        }

        const margin = 16;
        const gap = 12;
        const shareButton = getShareButtonAnchor();

        panel.style.top = "";
        panel.style.left = "";
        panel.style.right = "";
        panel.style.bottom = "";
        panel.style.transform = "";

        if (shareButton instanceof HTMLElement) {
            const shareRect = shareButton.getBoundingClientRect();
            const panelRect = panel.getBoundingClientRect();

            const top = clampNumber(
                shareRect.top + (shareRect.height / 2) - (panelRect.height / 2),
                margin,
                window.innerHeight - panelRect.height - margin
            );

            const left = clampNumber(
                shareRect.left - panelRect.width - gap,
                margin,
                window.innerWidth - panelRect.width - margin
            );

            panel.style.top = `${top}px`;
            panel.style.left = `${left}px`;

            return;
        }

        panel.style.top = "16px";
        panel.style.left = "calc(50% + 120px)";
        panel.style.transform = "translateX(-50%)";
    }

    function schedulePanelPositionUpdate() {
        if (positionFrame !== null) {
            return;
        }

        positionFrame = window.requestAnimationFrame(() => {
            positionFrame = null;
            updatePanelPosition();
        });
    }

    function installPanel() {
        const oldPanel = document.getElementById(panelId);

        if (oldPanel instanceof HTMLElement) {
            oldPanel.remove();
        }

        const panel = document.createElement("div");
        panel.id = panelId;

        Object.assign(panel.style, {
            position: "fixed",
            zIndex: "2147483647",
            padding: "10px",
            borderRadius: "10px",
            background: "rgba(0, 0, 0, 0.82)",
            color: "white",
            font: "12px -apple-system, BlinkMacSystemFont, sans-serif",
            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.35)",
            display: "flex",
            gap: "8px",
            alignItems: "center",
            whiteSpace: "nowrap"
        });

        const status = document.createElement("span");
        status.setAttribute("data-gptcontext-status", "true");
        status.textContent = "gptcontext active";

        const exportButton = document.createElement("button");
        exportButton.type = "button";
        exportButton.textContent = "Export tail";

        Object.assign(exportButton.style, {
            border: "0",
            borderRadius: "7px",
            padding: "6px 8px",
            cursor: "pointer"
        });

        exportButton.addEventListener("click", downloadExport);

        panel.append(status, exportButton);
        document.documentElement.appendChild(panel);

        updatePanelPosition();

        positionRefreshTimer = window.setTimeout(() => {
            positionRefreshTimer = null;
            updatePanelPosition();
        }, 250);
    }

    const observer = new MutationObserver(schedulePrune);

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    window.addEventListener("resize", schedulePanelPositionUpdate);

    installPanel();
    pruneOldTurns();

    window.__gptcontextStop = () => {
        observer.disconnect();
        window.removeEventListener("resize", schedulePanelPositionUpdate);

        if (positionFrame !== null) {
            window.cancelAnimationFrame(positionFrame);
            positionFrame = null;
        }

        if (positionRefreshTimer !== null) {
            window.clearTimeout(positionRefreshTimer);
            positionRefreshTimer = null;
        }

        getConversationTurns().forEach((turn) => {
            restoreTurn(turn);
        });

        const panel = document.getElementById(panelId);

        if (panel instanceof HTMLElement) {
            panel.remove();
        }

        delete window.__gptcontextStop;
    };
})();
