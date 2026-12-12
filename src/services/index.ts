// Service instances with dependency injection
// RecipeService pulls in the GraphQL schema classes, whose decorators need this polyfill first
import 'reflect-metadata'
import { Resend } from 'resend'

import { getStripe, SubscriptionRepository } from '@/libs/billing'
import { readBookBucket } from '@/libs/book'
import { db } from '@/libs/DB'
import { Env } from '@/libs/Env'
import { NewsletterRepository } from '@/libs/newsletter/NewsletterRepository'
import { getBaseUrl } from '@/utils/Env'

import { BasketService } from './BasketService'
import { BillingService } from './BillingService'
import { ContactService } from './ContactService'
import { EmailService } from './EmailService'
import { EmailSubscriptionService } from './EmailSubscriptionService'
import { GroceryService } from './GroceryService'
import { NewsletterService } from './NewsletterService'
import { RecipeService } from './RecipeService'
import { UserService } from './UserService'

// Create services with their dependencies
const resend = Env.RESEND_API_KEY ? new Resend(Env.RESEND_API_KEY) : null
const emailService = new EmailService(resend)
const contactService = new ContactService(emailService)
const emailSubscriptionService = new EmailSubscriptionService(emailService)
const basketService = new BasketService()
const groceryService = new GroceryService(basketService)
const newsletterService = new NewsletterService(
  new NewsletterRepository(db),
  emailService
)
const recipeService = new RecipeService()
const userService = new UserService()
const billingService = new BillingService({
  repository: new SubscriptionRepository(),
  emailService,
  getStripe,
  getBookBucket: () => {
    const result = readBookBucket(Env)
    return 'bucket' in result ? result.bucket : undefined
  },
  appUrl: getBaseUrl,
})

export const services = {
  basketService,
  billingService,
  contactService,
  emailSubscriptionService,
  groceryService,
  newsletterService,
  recipeService,
  userService,
}

// Export types for dependency injection
export type { BasketService }
export type { BillingService }
export type { ContactService }
export type { EmailSubscriptionService }
export type { GroceryService }
export type { RecipeService }
export type { UserService }
