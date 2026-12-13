/// <reference lib="webworker" />

// Test hosts run inside worker-like realms (`self.postMessage`), so the test
// program needs webworker globals. Published declarations must not pull this
// lib in: consumers targeting the DOM would get duplicate-identifier errors.
