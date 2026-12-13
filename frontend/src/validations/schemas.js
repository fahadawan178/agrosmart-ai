import { z } from 'zod';

const req = (label) => z.string().trim().min(1, `${label} is required`);
const optStr = z.string().trim().optional().or(z.literal(''));
const optNum = (label, min, max) => z.union([z.literal(''), z.coerce.number({ invalid_type_error: `${label} must be a number` }).min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`)]).optional();
const reqNum = (label, min = 0) => z.coerce.number({ invalid_type_error: `${label} is required` }).min(min, `${label} must be at least ${min}`);
const email = z.string().trim().email('Enter a valid email address');
const password = z.string().min(8, 'Password must be at least 8 characters');

export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });
export const registerSchema = z.object({
  name: req('Name').min(2, 'Name must be at least 2 characters'), email, password,
  phone: optStr, language: z.enum(['en', 'ur']).default('en'),
});
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: req('Reset token'), new_password: password });
export const profileSchema = z.object({ name: req('Name'), email, phone: optStr, language: z.enum(['en', 'ur']).optional() });

export const farmSchema = z.object({
  name: req('Farm name'), location: req('Location'),
  latitude: optNum('Latitude', -90, 90), longitude: optNum('Longitude', -180, 180),
  size_acres: optNum('Size', 0, 1000000), soil_type: optStr, irrigation_source: optStr,
});
export const fieldSchema = z.object({
  farm_id: reqNum('Farm', 1), name: req('Field name'), area_acres: optNum('Area', 0, 1000000),
  soil_ph: optNum('Soil pH', 0, 14), soil_type: optStr, water_availability: optStr, notes: optStr,
});
export const cropSchema = z.object({
  field_id: reqNum('Field', 1), name: req('Crop name'), category: optStr,
  planting_date: optStr, expected_harvest_date: optStr, growth_stage: optStr,
  status: z.enum(['planned', 'growing', 'harvested', 'failed']).default('growing'), notes: optStr,
});
export const recommendationSchema = z.object({
  soil_type: req('Soil type'), soil_ph: reqNum('Soil pH').max(14, 'Soil pH must be at most 14'),
  temperature: z.coerce.number({ invalid_type_error: 'Temperature is required' }),
  humidity: reqNum('Humidity').max(100, 'Humidity must be at most 100'),
  rainfall_mm: reqNum('Rainfall'), irrigation_available: z.boolean().default(false),
  location: optStr, season: optStr,
});
export const irrigationPlanSchema = z.object({
  field_id: reqNum('Field', 1), crop_id: optNum('Crop', 1), scheduled_date: req('Scheduled date'),
  water_quantity_liters: optNum('Water quantity', 0, 1e12), method: optStr,
  status: z.enum(['planned', 'completed', 'cancelled', 'missed']).default('planned'), notes: optStr,
});
export const irrigationRecordSchema = z.object({
  field_id: reqNum('Field', 1), crop_id: optNum('Crop', 1), irrigation_date: req('Irrigation date'),
  water_quantity_liters: optNum('Water quantity', 0, 1e12), method: optStr, notes: optStr,
});
export const expenseSchema = z.object({
  category: req('Category'), amount: reqNum('Amount').positive('Amount must be greater than 0'),
  expense_date: req('Expense date'), description: optStr, farm_id: optNum('Farm', 1),
});
export const harvestSchema = z.object({
  crop_name: req('Crop name'), harvest_date: req('Harvest date'),
  quantity: reqNum('Quantity').positive('Quantity must be greater than 0'),
  unit: req('Unit'), field_id: optNum('Field', 1), notes: optStr,
});
export const weatherCoordsSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90), longitude: z.coerce.number().min(-180).max(180),
});
