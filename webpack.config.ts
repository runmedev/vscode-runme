import path from 'node:path'

import ForkTsCheckerWebpackPlugin from 'fork-ts-checker-webpack-plugin'
import { Configuration, DefinePlugin } from 'webpack'

enum Mode {
  PRODUCTION = 'production',
  DEVELOPMENT = 'development'
}
const mode = process.env.NODE_ENV !== Mode.DEVELOPMENT
  ? Mode.PRODUCTION
  : Mode.DEVELOPMENT
const testToken = 'globalThis._RUNME_TEST_TOKEN'

const baseConfig: Partial<Configuration> = {
  mode,
  devtool: 'source-map',
  externals: {
    vscode: 'commonjs vscode',
  },
  resolve: {
    extensions: ['.ts', '.js']
  },
  plugins: [
    new ForkTsCheckerWebpackPlugin({
      typescript: {
        configFile: path.join(__dirname, 'tsconfig.json'),
        memoryLimit: 4096, // Allocate 2x the default memory limit
      },
    })
  ],
  infrastructureLogging: {
    level: 'log', // enables logging required for problem matchers
  },
  module: {
    rules: [
      {
        test: /\.d\.ts$/,
        type: 'asset/source',
        generator: { emit: false },
      },
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        // esnext keeps import() so webpack can split lazy modules into chunks
        use: [{ loader: 'ts-loader', options: { compilerOptions: { module: 'esnext' } } }],
      },
      {
        test: /\.m?js/,
        resolve: {
          fullySpecified: false
        }
      }
    ],
  }
}

const rendererConfig: Configuration = {
  ...baseConfig,
  devtool: 'nosources-source-map',
  entry: path.resolve('src', 'client', 'index.ts'),
  experiments: { outputModule: true },
  output: {
    path: path.resolve(__dirname, 'out'),
    filename: 'client.js',
    libraryTarget: 'module',
    chunkFormat: 'module'
  },
  target: 'web',
  module: {
    rules: [
      {
        test: /\.m?js/,
        resolve: {
          fullySpecified: false
        }
      },
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'ts-loader',
            options: {
              transpileOnly: true,
              compilerOptions: {
                sourceMap: false,
              }
            }
          }
        ],
      }
    ]
  }
}

const extensionConfig: Configuration = {
  ...baseConfig,
  target: 'node',
  entry: {
    extension: path.resolve(__dirname, 'src', 'extension', 'index.ts'),
  },
  externals: ['vscode'],
  output: {
    path: path.resolve(__dirname, 'out'),
    libraryTarget: 'commonjs2',
    devtoolModuleFilenameTemplate: '../[resource-path]',
  },
  plugins: [
    new DefinePlugin({
      INSTRUMENTATION_KEY: JSON.stringify(process.env.INSTRUMENTATION_KEY || 'invalid'),
      CONNECTION_STR: JSON.stringify(process.env.CONNECTION_STR || 'invalid'),
      [testToken]: mode === Mode.DEVELOPMENT
        ? testToken
        : 'false'
    })
  ]
}

export default [extensionConfig, rendererConfig]
