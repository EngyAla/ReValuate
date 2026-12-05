import {
  ValidationArguments,
  ValidationOptions,
  registerDecorator,
} from 'class-validator';

/**
 * Requires the annotated property to equal another property of the same DTO
 * (`confirmPassword` vs `password`). The value is validated but never persisted.
 */
export const Match = (property: string, validationOptions?: ValidationOptions) =>
  (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'match',
      target: object.constructor,
      propertyName,
      constraints: [property],
      options: validationOptions,
      validator: {
        validate(value: unknown, arguments_: ValidationArguments): boolean {
          const [relatedProperty] = arguments_.constraints as [string];
          const relatedValue = (arguments_.object as Record<string, unknown>)[relatedProperty];
          return value === relatedValue;
        },
        defaultMessage(arguments_: ValidationArguments): string {
          const [relatedProperty] = arguments_.constraints as [string];
          return `${arguments_.property} must match ${relatedProperty}`;
        },
      },
    });
  };
