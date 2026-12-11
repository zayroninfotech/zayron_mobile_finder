// Keep these rules aligned with Django's signup password validators.
export function signupPasswordMessage(password: string, minLength = 12): string {
    const length = Array.from(password).length
    if (length === 0) return 'Password is required.'
    if (length > 128) return 'Please enter no more than 128 characters.'

    const missing: string[] = []
    if (!/\p{Lowercase}/u.test(password)) missing.push('one lowercase')
    if (!/\p{Uppercase}/u.test(password)) missing.push('one uppercase')
    if (!/\p{Nd}/u.test(password)) missing.push('one number')
    // Existing Django validator accepts non-alphanumeric characters, including spaces.
    if (!/[^\p{L}\p{N}]/u.test(password)) missing.push('one special character')
    if (missing.length) {
        const last = missing[missing.length - 1]
        const requirements = missing.length === 1 ? last : `${missing.slice(0, -1).join(', ')} and ${last}`
        return `Use at least ${requirements}`
    }

    if (length < minLength) {
        return minLength > 12
            ? `Password must be at least ${minLength} characters.`
            : 'Password is too short.'
    }
    return ''
}
