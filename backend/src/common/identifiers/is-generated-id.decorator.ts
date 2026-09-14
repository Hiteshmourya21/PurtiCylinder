import { registerDecorator, ValidationOptions } from 'class-validator';
import { isValidGeneratedId } from './id-format.util';

// Replaces class-validator's built-in @IsMongoId() now that document _id
// values are app-generated strings (e.g. "purti-u-000001"), not ObjectIds.
export function IsGeneratedId(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isGeneratedId',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          return isValidGeneratedId(value);
        },
        defaultMessage() {
          return `${propertyName} must be a valid ID`;
        },
      },
    });
  };
}
