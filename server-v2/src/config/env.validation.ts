import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  ACCESS_PASSWORD: Joi.number().required(),

  MEDIA_ROOT: Joi.string().required(),
});
