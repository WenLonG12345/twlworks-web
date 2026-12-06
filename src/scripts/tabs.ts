// [data-tabs] containers: role="tab" buttons point at role="tabpanel" via aria-controls.
// The server renders the first tab selected, so the page works before (and without) this script.
for (const root of document.querySelectorAll<HTMLElement>("[data-tabs]")) {
	const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

	const select = (tab: HTMLButtonElement) => {
		for (const t of tabs) {
			const on = t === tab;
			t.setAttribute("aria-selected", String(on));
			t.tabIndex = on ? 0 : -1;
			const panel = document.getElementById(
				t.getAttribute("aria-controls") ?? "",
			);
			if (panel) panel.hidden = !on;
		}
	};

	for (const tab of tabs) tab.addEventListener("click", () => select(tab));

	// arrow keys move between tabs, per the WAI-ARIA tabs pattern
	root.addEventListener("keydown", (e) => {
		const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
		const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
		if (i < 0 || !step) return;
		const next = tabs[(i + step + tabs.length) % tabs.length];
		next.focus();
		select(next);
	});
}
