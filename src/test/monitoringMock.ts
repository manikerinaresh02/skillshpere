// Stand-in for src/lib/monitoring in Jest, which can't read `import.meta.env`.
export const initMonitoring = jest.fn();
export const reportError = jest.fn();
export const setMonitoringUser = jest.fn();
