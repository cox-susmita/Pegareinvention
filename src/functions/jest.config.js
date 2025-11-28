/**
 * Jest configuration for Lambda unit tests
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '../../',
  testMatch: ['**/tests/unit/**/*.spec.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: {
        baseUrl: '.',
        paths: {
          '@lib/*': ['src/lib/*'],
          '@handlers/*': ['src/handlers/*'],
        },
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        skipLibCheck: true,
        strict: false,
      },
    }],
  },
  moduleNameMapper: {
    '^@lib/(.*)$': '<rootDir>/src/lib/$1',
    '^@handlers/(.*)$': '<rootDir>/src/handlers/$1',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/dist/**',
    '!src/functions/node_modules/**',
    '!**/*.spec.ts',
  ],
  coverageDirectory: '<rootDir>/coverage',
};
