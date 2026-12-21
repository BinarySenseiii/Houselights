import CollectionCard from '@/components/collections/CollectionCard'
import CollectionFormModal from '@/components/collections/CollectionFormModal'
import Meta from '@/components/Seo'
import { EmptyState, SignInPrompt } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMyCollections } from '@/features/collections/hooks'
import { collectionHref } from '@/features/collections/types'
import PageShell from '@/layout/PageShell'
import { AspectRatio, Button, Skeleton, Stack, Text, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useRouter } from 'next/router'
import React from 'react'
import toast from 'react-hot-toast'
import { BsCollection, BsPlusLg } from 'react-icons/bs'

const Grid = ({ children }: { children: React.ReactNode }) => <div className="rr-poster-grid">{children}</div>

export default function CollectionsPage() {
	const router = useRouter()
	const { user, loading: authLoading } = useAuth()
	const { owned, shared, loading } = useMyCollections()
	const [creating, { open, close }] = useDisclosure(false)

	if (!authLoading && !user) {
		return (
			<PageShell>
				<Meta title="Collections" />
				<SignInPrompt
					title="Your collections"
					body="Sign in to group movies your way: a director’s best, a weekend marathon, films to show a friend."
				/>
			</PageShell>
		)
	}

	const newButton = (
		<Button leftIcon={<BsPlusLg size={13} />} onClick={open}>
			New collection
		</Button>
	)

	return (
		<PageShell
			title="Collections"
			description="Lists you make and share. Keep them public, give friends the link, or keep them to yourself."
			actions={newButton}
		>
			<Meta title="Collections" />

			{loading || authLoading ? (
				<Grid>
					{Array.from({ length: 6 }).map((_, i) => (
						<AspectRatio key={i} ratio={2 / 3}>
							<Skeleton radius="sm" />
						</AspectRatio>
					))}
				</Grid>
			) : (
				<Stack spacing={48}>
					<section aria-labelledby="mine">
						<Title order={2} id="mine" mb="md">
							Yours
						</Title>
						{owned.length ? (
							<Grid>
								{owned.map(c => (
									<CollectionCard key={c.id} collection={c} />
								))}
							</Grid>
						) : (
							<EmptyState
								icon={<BsCollection />}
								title="No collections yet"
								body="Start one here, or use the collection button on any movie page."
								action={newButton}
							/>
						)}
					</section>

					{shared.length > 0 && (
						<section aria-labelledby="shared">
							<Title order={2} id="shared" mb={4}>
								Shared with you
							</Title>
							<Text size="sm" color="dimmed" mb="md">
								You can add, remove and reorder movies in these.
							</Text>
							<Grid>
								{shared.map(c => (
									<CollectionCard key={c.id} collection={c} showOwner />
								))}
							</Grid>
						</section>
					)}
				</Stack>
			)}

			<CollectionFormModal opened={creating} onClose={close} onSaved={id => {
					toast.success('Collection created')
					router.push(collectionHref(id))
				}} />
		</PageShell>
	)
}
