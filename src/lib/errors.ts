/** Base class for the project's own errors. */
export class AppError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** Missing or invalid configuration (environment variables, config files). */
export class ConfigError extends AppError {}
