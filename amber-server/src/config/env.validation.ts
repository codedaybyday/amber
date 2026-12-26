import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  ACCESS_PASSWORD: Joi.string().min(1).required(),
  MEDIA_ROOT: Joi.string().required(),
  DATABASE_URL: Joi.string().optional(),
  SESSION_SECRET: Joi.string().optional(),
  MEDIA_TRASH: Joi.string().optional(),
  PORT: Joi.alternatives().try(Joi.string(), Joi.number()).optional(),
  NODE_ENV: Joi.string().optional(),
  CORS_ORIGIN: Joi.string().optional(),
  DEV_CLIENT_URL: Joi.string().optional(),
});
