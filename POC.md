# Permify POC

### Schema

`User`

```
entity User{}
```

`Organization` 

```
entity organization {
    // RBAC Roles
    relation admin @user
    relation member @user

    // Permissions based on roles
    permission manage = admin
    permission access = admin or member
}
```

`Folder`

```
entity folder {
    // Ownership relation
    relation owner @user
    
    // Sharing relations (ReBAC)
    relation editor @user
    relation viewer @user
    
    // Parent folder relation (for inheritance - ReBAC)
    relation parent @folder
    
    // ABAC: Attribute for public access
    attribute is_public boolean

    // View permission: owner, editor, viewer, OR inherited from parent, OR public
    permission view = owner or editor or viewer or parent.view or is_public
    
    // Edit permission: owner, editor, OR inherited from parent (if parent allows edit)
    permission edit = owner or editor or parent.edit
    
    // Delete permission: only owner
    permission delete = owner
    
    // Share permission: owner or editor can share
    permission share = owner or editor or parent.share
}
```

`File`

```
entity file {
    // Ownership relation
    relation owner @user
    
    // Sharing relations (ReBAC)
    relation editor @user
    relation viewer @user
    
    // Parent folder relation (for inheritance - ReBAC)
    relation parent @folder
    
    // ABAC: Attribute for public access
    attribute is_public boolean

    // View permission: owner, editor, viewer, OR inherited from parent folder, OR public
    permission view = owner or editor or viewer or parent.view or is_public
    
    // Edit permission: owner, editor, OR inherited from parent folder
    permission edit = owner or editor or parent.edit
    
    // Delete permission: only owner
    permission delete = owner
    
    // Share permission: owner or editor can share
    permission share = owner or editor or parent.share
}
```

## Data Storage:

### Permify:

![image.png](image.png)

## Folder Structure

```jsx
├── Folder 1 (56bda983-33dd-401a-8059-773c96c6d783) [owner: vivek]
│   ├── Folder 1.1 (63cae6bd-f47b-4bf3-a758-99cf14f9b081)
│   │   ├── file-1.1-1.txt (9d9649db-1c77-41e6-9fa6-2177b57012fc)
│   │   ├── file-1.1-2.txt (243c0663-f0f7-4d35-8365-a42f87f520c9)
│   │   └── file-1.1-3.txt (2d4af492-9a80-480a-b859-6af786c9cbfd)
│   │
│   ├── Folder 1.2 (ae183df6-3cf3-4e3c-a6d5-27f532ea2255)
│   │   └── file-1.2-1.txt (be2bd9d1-afc2-481e-951b-831d980faf7d)
│   │
│   └── Folder 1.3 (1091e618-7bb2-4a9c-a27e-6651985d427e)
│
├── Folder 2 (375461bb-85a4-4cce-97e4-e4e52bc437da) [owner: vivek]
│   ├── Folder 2.1 (b5421912-b100-4f50-9907-92cd7e170172)
│   │   ├── Folder 2.1.1 (4ada8aea-ab74-4b47-9de6-a4509797abb9)
│   │   └── Folder 2.1.2 (31b3e85a-58d4-4a69-8bc7-a604a7e480db)
│   │
│   └── Folder 2.2 (7adc087a-7c12-4142-a6b3-0ae7b7f03dab)
│
├── Folder 3 (5e62c972-f956-41ec-9c83-8a3b2d61a356) [owner: user1]
│   ├── Folder 3.1 (6f2e5bcc-18ab-4b29-bae5-159019af23a0)
│   │
│   ├── Folder 3.2 (c3f65ae1-f4c1-4bff-828d-0cf883563ebb)
│   │
│   ├── Folder 3.3 (c30a38b8-4d2a-4451-b96b-18cbc20906a3)
│   │   ├── file-3.3-1.txt (eaf76ef7-bf3f-4e32-b560-4986b68b5bdb)
│   │   └── file-3.3-2.txt (49f525b3-2f5b-4026-a687-4ff20e4e588c)
│   │
│   └── Folder 3.4 (62176d45-660d-468e-97dc-9b854f1e395a)
│       ├── Folder 3.4.1 (f5604b5c-c79b-4ba3-aa9d-7754e1d134ea)
│       │   ├── file-3.4.1-1.txt (7aa1478f-2ad1-4394-a777-050364be24f0)
│       │   └── file-3.4.1-2.txt (9c204df2-ee99-4d0b-a575-2e64b3de5414)
│       │
│       ├── Folder 3.4.2 (fe1cc3d3-16f5-4084-ab59-6f76622b5c3b)
│       │   ├── file-3.4.2-1.txt (d365f040-486b-4e09-b338-8b2ed724ebfc)
│       │   └── file-3.4.2-2.txt (ccfd41c0-735f-409f-a615-fbf913bf9dba)
│       │
│       ├── Folder 3.4.3 (26f7fc03-4e1b-4d02-a6c6-aea25206f077)
│       │   ├── Folder 3.4.3.1 (32288738-93e4-4a1b-bf1f-7af53c209d7a)
│       │   │   ├── file-3.4.3.1-1.txt (8957f196-598b-4443-af62-bd2e55484653)
│       │   │   └── file-3.4.3.1-2.txt (f2c99e60-24e3-4cd9-bf2b-452c88bd76a6)
│       │   │
│       │   ├── Folder 3.4.3.2 (0a92fcba-11e4-4814-8051-dc375bc73b9d)
│       │   │   ├── file-3.4.3.2-1.txt (cea86e5b-bd7f-4283-8edd-dff9eda99541)
│       │   │   └── file-3.4.3.2-2.txt (ffaeb9be-edb6-4f21-8a26-be2db45ecdf4)
│       │   │
│       │   ├── file-3.4.3-1.txt (f130ea65-cfbd-4eaf-8b07-0d44fd0e1521)
│       │   └── file-3.4.3-2.txt (f51faa99-a288-43bc-8798-41911c0cd5b7)
│       │
│       ├── file-3.4-1.txt (d2894d24-fc8e-4afe-abdf-aa35f01ba891)
│       ├── file-3.4-2.txt (4c746227-a1e1-40ba-a7a5-d4aef3d66387)
│       └── file-3.4-3.txt (c2c2f9e4-ddb4-4dae-99c5-c2b6d2b867c9)
│
├── Folder 4 (77011ff1-e5ce-44e5-bcf6-36545e969651) [owner: user2]
│   └── file-4-1.txt (a2cadd8d-b3e3-45db-837a-fbeaf558e650)
│
└── root-level.txt (2a5af61f-9f27-4066-9aa8-53f604853422)
```

### Test 1:

`Share specific file & check the access using different users` 

`file was shared to [user1] with read access` :

```
curl --location 'http://localhost:3000/files/2d4af492-9a80-480a-b859-6af786c9cbfd/share' \
--header 'X-User-Id: vivek' \
--header 'Content-Type: application/json' \
--data '{
    "target_user_id": "user1",
    "role": "viewer"
}'
```

| User | Permission | Expected Output | Output | Test Result |
| --- | --- | --- | --- | --- |
| vivek | view | allowed | allowed | ✅ |
| vivek | edit | allowed | allowed | ✅ |
| vivek | delete | allowed | allowed | ✅ |
| vivek | share | allowed | allowed | ✅ |
| user1 | view | allowed | allowed | ✅ |
| user1 | edit | not allowed | not allowed | ✅ |
| user1 | delete | not allowed | not allowed | ✅ |
| user1 | share  | not allowed | not allowed | ✅ |
| any other user | any permission | not allowed | not allowed | ✅ |

`[user1]'s access was updated with the edit` :

```
curl --location 'http://localhost:3000/files/2d4af492-9a80-480a-b859-6af786c9cbfd/share' \
--header 'X-User-Id: vivek' \
--header 'Content-Type: application/json' \
--data '{
    "target_user_id": "user1",
    "role": "viewer"
}'
```

| User Id | Permissoin | Expected Output | Output | Test Result |
| --- | --- | --- | --- | --- |
| user1 | view | allowed | allowed | ✅ |
| user1 | edit | allowed | allowed | ✅ |
| user1 | delete | not allowed | not allowed | ✅ |
| user1 | share  | allowed | allowed | ✅ |

### Test 2:

`Share parent folder and check for the nested access` 

`Folder 3.4.3(26f7fc03-4e1b-4d02-a6c6-aea25206f077) was shared with [vivek] with read access:`

```
curl --location 'http://localhost:3000/folders/26f7fc03-4e1b-4d02-a6c6-aea25206f077/share' \
--header 'X-User-Id: user1' \
--header 'Content-Type: application/json' \
--data '{
    "target_user_id": "vivek",
    "role": "viewer"
}'
```

Database entry after this api:

| id | entity_type | entity_id | relation | subject_type | subject_id | subject_relation | create_tx_id | expire_tx_id | tenant_id |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 125 | folder | 26f7fc03-4e1b-4d02-a6c6-aea25206f077 | editor | user | vivek |  | 990 | 9223372036854775807 | file-manager-tenant |

Check access for user [vivek]:

| Resource Name | Access Type | Expected Output | Output | Test Result |
| --- | --- | --- | --- | --- |
| Folder 3.4 | Any Access | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.1 | Any Access | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3 | view  | Allowed | Allowed | ✅ |
| Folder 3.4.3 | edit | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3 | share | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3 | delete | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3.1 | view | Allowed | Allowed | ✅ |
| Folder 3.4.3.1 | edit | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3.1 | delete | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3.1 | share | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3.2 | view | Allowed | Allowed | ✅ |
| Folder 3.4.3.2 | Any other than view | Not Allowed | Not Allowed | ✅ |
| file-3.4.3.1-1.txt | view | Allowed | Allowed | ✅ |
| file-3.4.3.1-1.txt | Any other than view | Not Allowed | Not Allowed | ✅ |
| file-3.4-1.txt | Any Permission | Not Allowed | Not Allowed | ✅ |

`Update access to edit for user [vivek]`:

| Resource Name | Access Type | Expected Output | Output | Test Result |
| --- | --- | --- | --- | --- |
| Folder 3.4.3 | delete | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3 | Any other than delete | Allowed | Allowed | ✅ |
| Folder 3.4.3.1 | delete | Not Allowed | Not Allowed | ✅ |
| Folder 3.4.3.1 | Any other than delete | Allowed | Allowed | ✅ |
| file-3.4.3.1-1.txt | delete | Not Allowed | Not Allowed | ✅ |
| file-3.4.3.1-1.txt | Any other than delete | Allowed | Allowed | ✅ |
| file-3.4.3-1.txt | delete | Not Allowed | Not Allowed | ✅ |
| file-3.4.3-1.txt | Any other than delete | Allowed | Allowed | ✅ |
| file-3.4-1.txt | Any access | Not Allowed | Not Allowed | ✅ |

`Create Folder with public access`

```
curl --location 'http://localhost:3000/folders' \
--header 'X-User-Id: user2' \
--header 'Content-Type: application/json' \
--data '{
    "name": "Public Folder",
    "is_public": true
}'
```

### Attribute data entry in the DB:

| id | entity_type | entity_id | attribute | value | tenant_id | created_tx_id | expired_tx_id |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 49 | folder | 39292ec3-b7fb-47f9-aa84-38286b2ef5e3 | is_public | {"data": true, "@type": "[type.googleapis.com/base.v1.BooleanValue](http://type.googleapis.com/base.v1.BooleanValue)"} | file-manager-tenant | 992 | 9223372036854775807 |

`Check access for the folder with all users` 

| User | Access Type | Expected Output | Output | Test Result |
| --- | --- | --- | --- | --- |
| user2 | all access | Allowed | Allowed | ✅ |
| vivek | view | Allowed | Allowed | ✅ |
| vivek | Any other than view | Not Allowed | Not Allowed | ✅ |
| user1 | view | Allowed | Not Allowed | ✅ |
| user1 | Any other than view | Not Allowed | Not Allowed | ✅ |

When there are multiple permission present for the entity → Highest level of permission is getting considered.

- [x]  Need to check How permission are getting traversed
- [x]  Check if api exist to get permissions of specific entity with specific subject
    - [ ]  No, we need to provide perm file only.
- [ ]  How can I restrict list of entity with parent only.
    - [ ]  If access of A is read then return A only do not return nested folders under A.
    
    No, permify do not provide this directly. We have to update response manually.
    
- [ ]  Scalability → What is latency if millions of records are present.

# Scalability & Latency Analysis for This Permify Schema

## The Core Challenge: Graph Traversal

Your schema's most expensive operation is **permission inheritance through `parent.view`, `parent.edit`, and `parent.share`**. These create recursive graph traversals. When you check if a user can view a file, Permify must potentially walk up the entire folder hierarchy:

```
file → parent folder → grandparent folder → ... → root folder
```

Each hop is an additional lookup. A deeply nested structure (e.g., 20 levels deep) means up to 20 chained checks *per permission evaluation*.

## Latency Breakdown at Scale (Millions of Records)

**Simple direct checks** (e.g., "is user X the owner of file Y?") are fast — essentially a key-value lookup. With proper indexing, this stays in the **low single-digit milliseconds** even at millions of tuples.

**Inherited permission checks** are where latency grows. The cost depends on two factors: **depth of the folder hierarchy** and **fan-out of relations** (how many users/groups are attached at each level).

Rough expectations with millions of relationship tuples:

| Scenario | Expected Latency | Why |
| --- | --- | --- |
| Direct relation (owner, editor, viewer) | **1–5 ms** | Single tuple lookup |
| Shallow inheritance (2–3 levels) | **5–15 ms** | A few chained lookups |
| Deep inheritance (10–20 levels) | **20–80 ms** | Linear chain traversal |
| Deep inheritance + `is_public` ABAC check | **30–100 ms** | Graph walk + attribute fetch |
| Worst case: deep nesting with broad fan-out | **100–500+ ms** | Combinatorial expansion |

## Why It Can Get Expensive

**1. Recursive parent walks are sequential by nature.** `parent.edit` means: fetch the parent, then check `edit` on that parent, which itself may check `parent.edit` again. This is inherently serial.

**2. The `or` clauses create branching.** For `view = owner or editor or viewer or parent.view or is_public`, Permify must evaluate multiple branches. It can short-circuit on the first `true`, but in the **denial case** (permission denied), it must exhaust *all* branches — which is the most expensive path.

**3. ABAC attributes (`is_public`) add a separate data fetch** on top of the relationship graph walk.

## What Permify Does to Mitigate This

Permify's engine uses a few strategies internally: parallel evaluation of `or` branches, caching of intermediate results, and indexing on entity-relation pairs. But at millions of tuples, these help with throughput more than with tail latency on deep hierarchies.

## Practical Recommendations

**Keep folder nesting shallow.** If you can cap hierarchy depth at 5–7 levels, latency stays manageable. This is the single biggest lever.

**Cache aggressively at the application layer.** Permission results for a given (user, resource, permission) triple can be cached with a short TTL and invalidated on relationship changes. Most real-world access patterns are highly repetitive.

**Denormalize for hot paths.** If you find that `parent.view` walks are your bottleneck, consider writing explicit `viewer` relations at each level when a folder is shared, rather than relying purely on inheritance. This trades write complexity for read speed.

**Use Permify's lookup/streaming APIs** to pre-compute "which resources can user X access?" rather than checking one-by-one at request time.

**Partition by organization.** Since your schema has an `organization` entity, the relationship graph for one org is isolated from another. This naturally limits the working set size per query.

## The Bottom Line

At millions of records with shallow hierarchies (≤5 levels), expect **p50 latency of 5–15ms and p99 under 50ms** for most checks. With deep nesting (15+ levels) and worst-case denial paths, you could see **p99 spike to hundreds of milliseconds**. The schema itself is well-structured — the main risk is unbounded folder depth driving recursive traversal cost.