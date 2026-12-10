/** Base class for the project's own errors. */
export class AppError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** Missing or invalid configuration (environment variables, config files). */
export class ConfigError extends AppError {}

/** A news source could not be fetched or parsed. Never stops the other sources. */
export class FeedError extends AppError {}

/** The source's robots.txt does not allow fetching the feed. */
export class RobotsDisallowedError extends FeedError {}
