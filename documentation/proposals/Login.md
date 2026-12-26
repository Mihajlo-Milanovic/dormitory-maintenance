# Login

**Status:** Accepted

Account creation, activation and deactivation are described in [[Role split]].

## Login

- Users log in with email and password.
- They stay logged in until 7 days pass without use.
- Logging in to a deactivated account shows "Your account is no longer valid", whatever password is entered, so the person does not keep trying. It is shown before the message about an account that is not activated, and no new link is offered.
- Anyone who knows the email can therefore find out that the account was deactivated. This is accepted for the same reason as in [[Role split]].
- Deactivating an account ends all its sessions and invalidates all its links immediately.

## Links

| Link | Valid for |
|---|---|
| Account activation | 72 hours |
| Password reset | 1 hour |
| Confirming a new email address | 1 hour |

Each link works once, and a new one invalidates the previous one of the same kind.

## Password reset

- The answer is always the same, so nobody can find out whether an account exists.
- A link is sent only to an activated account that is not deactivated.
- Requests are rate-limited, see [Limits](#limits).
- Changing the password ends all existing sessions and invalidates all links, including one for a new email address. Otherwise someone who knew the old password could still take over the account.

## Limits

Everyone in the dorm can reach the app from the same network address. The main limit is therefore per email, and the limit per network address is high, so that residents do not block each other.

| Action | Per email | Per network address |
|---|---|---|
| Login | 5 failed attempts in 15 minutes, then a growing delay of up to 1 minute between attempts | 300 failed attempts in 15 minutes |
| Requesting an activation or password reset link | 3 per hour | 100 per hour |
| Requesting a link to confirm a new email address | 3 per hour, counted per account that requests it | No separate limit |

- All numbers are default values and can be changed in the configuration. The values per network address should be set according to the number of residents.
- Only failed logins count, so many people logging in at once do not use up the limit. A successful login clears the count for that email.
- Logging in to a deactivated account or one that is not activated also counts as a failed login. Otherwise checking many emails for such accounts would not be limited.
- An account is never locked because of failed logins, only delayed. Otherwise anyone who knows the email could keep its owner out for a long time.
- Someone who keeps entering wrong passwords for another person's email can keep renewing the delay, so the owner may struggle to log in while that lasts. This is accepted. On devices where the owner is already logged in, it affects only confirming a new email address.
- When the limit for a network address is reached, that action is refused for everyone at that address for 5 minutes, with a message to try again later. The count then starts from zero. The block is written to the server log.
- Someone in the dorm could cause this block on purpose. This is accepted, because it is short, people who are already logged in are not affected, and others can use another network, such as mobile data.
- Activation and password reset links for one email are counted together.
- Links for a new email address are counted per account, so a logged-in user cannot send many emails to other people's addresses. When this limit is reached, the user is told to try again later.
- The limits work the same for emails that have no account, so they do not reveal whether one exists. When the limit per email for links is reached, the answer stays the same and no email is sent.
- Behind a reverse proxy, the server takes the network address from the forwarded header only when the request comes from its own proxy. Otherwise all users would share one address, or anyone could fake theirs.

## Changing the email address

1. The owner of an activated account enters the new address in the settings.
2. A link is sent to the new address. The page it opens asks for the current password, so a stranger who receives the link because of a mistyped address cannot finish the change. The old address stays in use until then. Wrong passwords count as failed logins and are delayed in the same way.
3. After the correct password, the address is changed, all other links and sessions of that user stop working, and a notice is sent to the old address.

Before activation, the address is changed by whoever manages the account, see [[Role split]].

## Left out

- Two-factor login, login with Google or a similar service, public registration.
- CAPTCHA. It can be added later if blocking a network address turns out to be a problem.
