import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z
    .string({ required_error: 'Employee ID or email is required' })
    .trim()
    .min(1, 'Employee ID or email is required')
    .max(255, 'Identifier is too long'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(128, 'Password exceeds maximum length'),
  rememberMe: z.boolean().optional().default(false)
});

export const superAdminSchema = z.object({
  employeeId: z
    .string()
    .trim()
    .min(3, 'Employee ID must be at least 3 characters')
    .max(64, 'Employee ID must be at most 64 characters')
    .regex(/^[A-Za-z0-9._-]+$/, 'Employee ID may only contain letters, numbers, ., _, and -'),
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(150, 'Full name must be at most 150 characters'),
  email: z
    .string()
    .trim()
    .email('Valid corporate email is required')
    .max(255, 'Email must be at most 255 characters'),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters')
    .max(128, 'Password must be at most 128 characters')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
    .regex(/[a-z]/, 'Password must include at least one lowercase letter')
    .regex(/[0-9]/, 'Password must include at least one digit')
    .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character')
});
