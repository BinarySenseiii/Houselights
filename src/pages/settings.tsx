import AlertSettings from '@/components/AlertSettings'
import NotificationSettings from '@/components/NotificationSettings'
import BlockedAccounts from '@/components/social/BlockedAccounts'
import Meta from '@/components/Seo'
import { SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { UsernameTakenError, claimUsername, saveProfile } from '@/features/profile/firestore'
import { removeLibraryActivity } from '@/features/social/firestore'
import { GENRES } from '@/features/profile/genres'
import { BIO_MAX, DISPLAY_NAME_MAX, FAVORITE_GENRES_MAX, normaliseUsername, validateUsername } from '@/features/profile/types'
import PageShell from '@/layout/PageShell'
import { Button, Divider, Group, MultiSelect, Paper, Skeleton, Stack, Switch, Text, TextInput, Textarea, Title } from '@mantine/core'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { ReactNode, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

const Section = ({ id, title, description, children }: { id?: string; title: string; description: string; children: ReactNode }) => (
	<Paper id={id} p={{ base: 'md', sm: 'xl' }} radius="md" bg="dark.6" style={{ scrollMarginTop: 100 }}>
		<div className="grid gap-6 md:grid-cols-[240px_1fr]">
			<Stack spacing={4}>
				<Title order={3}>{title}</Title>
				<Text size="sm" color="dimmed">
					{description}
				</Text>
			</Stack>
			<div>{children}</div>
		</div>
	</Paper>
)

export default function SettingsPage() {
	const { user, profile, loading, signOut } = useAuth()

	const [displayName, setDisplayName] = useState('')
	const [bio, setBio] = useState('')
	const [genres, setGenres] = useState<string[]>([])
	const [isPrivate, setIsPrivate] = useState(false)
	const [username, setUsername] = useState('')
	const [usernameError, setUsernameError] = useState<string | null>(null)
	const [savingProfile, setSavingProfile] = useState(false)
	const [savingUsername, setSavingUsername] = useState(false)

	useEffect(() => {
		if (!profile) return
		setDisplayName(profile.displayName)
		setBio(profile.bio)
		setGenres(profile.favoriteGenres)
		setIsPrivate(profile.isPrivate)
		setUsername(profile.username ?? '')
	}, [profile])

	// Links such as /settings#notifications arrive before the sections exist, so scroll once they render.
	const router = useRouter()
	const ready = !!profile
	useEffect(() => {
		if (!ready) return
		const scrollToHash = () => {
			const id = window.location.hash.slice(1)
			if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
		}
		const timer = setTimeout(scrollToHash, 150)
		router.events.on('hashChangeComplete', scrollToHash)
		return () => {
			clearTimeout(timer)
			router.events.off('hashChangeComplete', scrollToHash)
		}
	}, [ready, router.events])

	if (!loading && !user) {
		return (
			<PageShell>
				<Meta title="Settings" />
				<SignInPrompt title="Settings" body="Sign in to edit your profile and privacy." />
			</PageShell>
		)
	}

	if (loading || !profile || !user) {
		return (
			<PageShell title="Settings">
				<Skeleton height={260} radius="md" />
			</PageShell>
		)
	}

	const profileChanged =
		displayName !== profile.displayName ||
		bio !== profile.bio ||
		isPrivate !== profile.isPrivate ||
		genres.join('|') !== profile.favoriteGenres.join('|')
	const nameError = displayName.trim().length === 0 ? 'Enter a display name.' : null

	const onSaveProfile = async (event: React.FormEvent) => {
		event.preventDefault()
		if (nameError) return
		setSavingProfile(true)
		try {
			const wentPrivate = isPrivate && !profile?.isPrivate
			await saveProfile(user.uid, { displayName: displayName.trim(), bio: bio.trim(), favoriteGenres: genres, isPrivate })
			if (wentPrivate) await removeLibraryActivity(user.uid).catch(err => console.error(err))
			toast.success('Profile saved')
		} catch (error) {
			console.error(error)
			toast.error('Could not save your profile. Try again.')
		} finally {
			setSavingProfile(false)
		}
	}

	const onSaveUsername = async (event: React.FormEvent) => {
		event.preventDefault()
		const problem = validateUsername(username)
		setUsernameError(problem)
		if (problem) return
		setSavingUsername(true)
		try {
			const saved = await claimUsername(user.uid, profile.username, username)
			toast.success(`Your profile is now at /u/${saved}`)
		} catch (error) {
			if (error instanceof UsernameTakenError) setUsernameError(error.message)
			else {
				console.error(error)
				toast.error('Could not save your username. Try again.')
			}
		} finally {
			setSavingUsername(false)
		}
	}

	const wanted = normaliseUsername(username)

	return (
		<PageShell
			title="Settings"
			description="How you appear to other people on ReelRiot."
			actions={
				profile.username ? (
					<Button component={Link} href={`/u/${profile.username}`} variant="default">
						View profile
					</Button>
				) : undefined
			}
		>
			<Meta title="Settings" />
			<Stack spacing="lg" maw={960}>
				<Section id="username" title="Username" description="Your profile address. Lowercase letters, numbers and underscores.">
					<form onSubmit={onSaveUsername}>
						<Group align="flex-start" spacing="sm" noWrap>
							<TextInput
								aria-label="Username"
								icon={<Text size="sm" color="dimmed">@</Text>}
								placeholder="e.g. faisal_watches"
								value={username}
								onChange={e => {
									setUsername(e.currentTarget.value)
									setUsernameError(null)
								}}
								error={usernameError}
								description={wanted && !usernameError ? `Your profile: /u/${wanted}` : undefined}
								className="flex-1"
								maxLength={20}
								autoComplete="off"
							/>
							<Button type="submit" loading={savingUsername} loaderPosition="center" disabled={wanted === (profile.username ?? '')}>
								{profile.username ? 'Change' : 'Claim'}
							</Button>
						</Group>
					</form>
				</Section>

				<form onSubmit={onSaveProfile}>
					<Stack spacing="lg">
						<Section title="Profile" description="Shown on your profile and next to your reviews.">
							<Stack>
								<TextInput
									label="Display name"
									value={displayName}
									onChange={e => setDisplayName(e.currentTarget.value)}
									maxLength={DISPLAY_NAME_MAX}
									error={nameError}
								/>
								<Textarea
									label="Bio"
									description={`${bio.length}/${BIO_MAX}`}
									placeholder="The movies you can’t stop recommending, in a sentence or two."
									value={bio}
									onChange={e => setBio(e.currentTarget.value.slice(0, BIO_MAX))}
									autosize
									minRows={2}
									maxRows={4}
								/>
								<MultiSelect
									label="Favourite genres"
									description={`Pick up to ${FAVORITE_GENRES_MAX}.`}
									data={GENRES}
									value={genres}
									onChange={value => setGenres(value.slice(0, FAVORITE_GENRES_MAX))}
									maxSelectedValues={FAVORITE_GENRES_MAX}
									searchable
									clearable
								/>
							</Stack>
						</Section>

						<Section title="Privacy" description="Your name, photo and bio are always visible. This controls your lists.">
							<Switch
								label="Private profile"
								description="Hide your watchlist, favourites and watch history from other people."
								checked={isPrivate}
								onChange={e => setIsPrivate(e.currentTarget.checked)}
								size="md"
							/>
						</Section>

						<Group position="right">
							<Button type="submit" disabled={!profileChanged || !!nameError} loading={savingProfile} loaderPosition="center">
								Save changes
							</Button>
						</Group>
					</Stack>
				</form>

				<Section
					id="notifications"
					title="Notifications"
					description="What shows up under the bell. Turning one off stops new ones; it doesn’t remove old ones."
				>
					<NotificationSettings />
				</Section>

				<Section
					id="alerts"
					title="Sounds and desktop notifications"
					description="How this browser tells you about something new. Sounds and desktop notifications are separate: have either, both or neither."
				>
					<AlertSettings />
				</Section>

				<Section
					id="blocked"
					title="Blocked accounts"
					description="They can’t follow you, reply to you, comment on your discussions or notify you, and you won’t see their posts."
				>
					<BlockedAccounts />
				</Section>

				<Divider color="dark.4" />

				<Section title="Account" description="Signed in with Google.">
					<Group position="apart">
						<Stack spacing={0}>
							<Text size="sm" color="dimmed">
								Email
							</Text>
							<Text>{user.email}</Text>
						</Stack>
						<Button variant="default" onClick={signOut}>
							Sign out
						</Button>
					</Group>
				</Section>
			</Stack>
		</PageShell>
	)
}
