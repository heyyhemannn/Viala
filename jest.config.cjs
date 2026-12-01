module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/eslint/__tests__/**/*.test.cjs'],
  testPathIgnorePatterns: ['/node_modules/'],
  collectCoverage: true,
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    'eslint/plugins/*.cjs',
  ],
  coverageReporters: ['text', 'lcov'],
};
