"""Builds src/moviedata.js: small samples of real rows for each of the 13 queries.
Usage: python3 make_movie_levels.py path/to/movies.db path/to/movies.sql
Every sample is loaded into an empty database and the submitted query is run on it, so the expected answer is what SQL really returns."""
import json, sqlite3, sys, os
db = sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True); sql = [q.strip() for q in open(sys.argv[2]).read().split(';\n') if q.strip()]
one = lambda s, *a: db.execute(s, a).fetchone()
def M(i): r = one('select id,title,year from movies where id=?', i); return dict(id=r[0], title=r[1], year=r[2])
def P(i): r = one('select id,name,birth from people where id=?', i); return dict(id=r[0], name=r[1], birth=r[2])
def R(i): r = one('select movie_id,rating from ratings where movie_id=?', i); return dict(movie_id=r[0], rating=r[1])
def link(t):
    def f(m, p): assert one(f'select 1 from {t} where movie_id=? and person_id=?', m, p), (t, m, p); return dict(movie_id=m, person_id=p)
    return f
S, D = link('stars'), link('directors')
def step(room, rows, ok, clause, need, why, no, **k): return dict(room=room, rows=[dict(v=r, ok=bool(ok(r))) for r in rows], clause=clause, need=need, why=why, no=no, **k)
L = []
def level(name, blurb, ask, steps, recap, **k): L.append(dict(name=name, blurb=blurb, ask=ask, steps=steps, recap=recap, **k))

level('Year of the Bat', 'One table, one filter.', 'Titles of all movies from 2008',
  [step('movies', map(M, [468569, 910970, 371746, 1010048, 499549, 1049413, 382932, 480249]), lambda r: r['year'] == 2008, ['WHERE year'], 'year = 2008', 'Keep a row only if `year = 2008` is true.', 'year is {year}, so `year = 2008` is false.')],
  [['FROM movies', 'Read from the movies table, one row per movie.'], ['WHERE year = 2008', 'Keep only the rows where this is true.'], ['SELECT title', 'Of the kept rows, show just the title.']], show='title')
level('Which Emma?', 'One row out of many.', 'The birth year of Emma Stone',
  [step('people', map(P, [668, 1297015, 731075, 914612, 138, 701]), lambda r: r['name'] == 'Emma Stone', ['WHERE name'], "name = 'Emma Stone'", 'Text needs quotes in SQL and must match exactly.', '`=` needs the whole name to match, and this is {name}.')],
  [['FROM people', 'Names and birth years live in people.'], ["WHERE name = 'Emma Stone'", 'An exact text match.'], ['SELECT birth', 'Show only the birth year, not the name.']], show='birth')
level('Fresh releases', 'Filter, then put in order.', 'Titles from 2018 or later, in alphabetical order',
  [step('movies', map(M, [4154796, 4154756, 1825683, 1979376, 3315342, 1431045, 451279, 2543164]), lambda r: r['year'] >= 2018, ['WHERE year'], 'year >= 2018', '`>=` includes 2018 itself.', '{year} is before 2018.')],
  [['WHERE year >= 2018', '2018 or later. `>` alone would lose 2018.'], ['ORDER BY title', 'Alphabetical. Ascending is the default, so no ASC needed.']], show='title', order=dict(cols=['title'], desc=False, text='ORDER BY title'))
level('Perfect tens', 'Many rows become one number.', 'How many movies have a rating of 10.0',
  [step('ratings', map(R, [10342460, 11099860, 8563656, 111161, 68646, 468569, 110912]), lambda r: r['rating'] == 10.0, ['WHERE rating'], 'rating = 10.0', 'Ratings are kept in their own table.', '{rating} is not 10.0.')],
  [['FROM ratings', 'No JOIN needed. The score is already here.'], ['WHERE rating = 10.0', 'Keep the perfect scores.'], ['COUNT(*)', 'Counts the rows that are left and returns one number.']], show='COUNT(*)', agg='COUNT')
level('The boy who LIKEd', 'Match a pattern, not the exact text.', 'Title and year of all Harry Potter movies, oldest first',
  [step('movies', map(M, [241527, 295297, 304141, 330373, 93148, 87386, 82503]), lambda r: r['title'].startswith('Harry Potter'), ['LIKE'], "title LIKE 'Harry Potter%'", '`%` stands for any text, so the title must *start* with Harry Potter.', '"{title}" does not start with Harry Potter.')],
  [["LIKE 'Harry Potter%'", '`%` matches anything after it, even nothing.'], ['ORDER BY year', 'Smallest year first.'], ['SELECT title, year', 'Two columns this time.']], show='title', order=dict(cols=['year'], desc=False, text='ORDER BY year'))
level('Average crowd', 'Your first JOIN.', 'The average rating of all movies from 2012',
  [step('movies', map(M, [1345836, 1853728, 848228, 1392170, 1454468, 800369, 1300854]), lambda r: r['year'] == 2012, ['WHERE movies.year'], 'year = 2012', 'The year is only in movies. The score is only in ratings. So you need both.', 'year is {year}, not 2012.', key='id'),
   step('ratings', map(R, [1345836, 1853728, 848228, 1392170, 1454468, 800369]), lambda r: r['movie_id'] in (1345836, 1853728, 848228, 1392170), ['JOIN movies ON'], 'movie_id = a movies.id you carry', '`JOIN ... ON` pairs rows whose ids are equal.', 'You carry no movie with id {movie_id}.', join=True)],
  [['JOIN movies ON', '`ratings.movie_id = movies.id` pairs each score with its movie.'], ['WHERE movies.year = 2012', 'Now the year can filter the ratings.'], ['AVG(ratings.rating)', 'One number: the mean of the ratings left.']], show='AVG(rating)', agg='AVG')
def mr(ids, keep): return [step('ratings', map(R, ids), lambda r: r['movie_id'] in keep, ['JOIN ratings ON'], 'movie_id = a movies.id you carry', 'Fetch each movie\'s rating by its id.', 'You carry no movie with id {movie_id}.', join=True)]
k7 = [1375666, 435761, 892769, 1130884]
level('Best of 2010', 'Order by two things at once.', '2010 movies with ratings, best first, ties by title',
  [step('movies', map(M, k7 + [499549, 848228, 371746]), lambda r: r['year'] == 2010, ['WHERE movies.year'], 'year = 2010', 'Filter first. It leaves fewer rows to follow.', 'year is {year}, not 2010.', key='id')] + mr(k7 + [499549, 848228], k7),
  [['JOIN ratings ON', 'Match by `movies.id = ratings.movie_id`.'], ['ORDER BY rating DESC', 'Highest first. Without DESC it would be lowest first.'], [', movies.title', 'Only used when two ratings are equal, as with the two 8.1 movies.']], show='title', order=dict(cols=['rating', 'title'], desc=True, text='ORDER BY rating DESC, title'))
toy = [158, 741, 725543, 1815]
level('Toy Story', 'Cross the bridge table.', 'Names of everyone who starred in Toy Story',
  [step('movies', map(M, [114709, 120363, 435761, 1979376]), lambda r: r['title'] == 'Toy Story', ['WHERE movies.title'], "title = 'Toy Story'", '`=` is exact, so the sequels do not match.', '"{title}" is a different title.', key='id'),
   step('stars', [S(114709, p) for p in toy] + [S(120363, 158), S(120363, 349), S(435761, 885)], lambda r: r['movie_id'] == 114709, ['JOIN movies ON'], 'movie_id = 114709', '`stars` has no names. It only links a movie_id to a person_id.', 'This credit belongs to movie {movie_id}.', join=True, key='person_id'),
   step('people', map(P, toy + [138, 701]), lambda r: r['id'] in toy, ['JOIN stars ON', 'people.id'], 'id = a person_id you carry', 'Swap each person_id for a name.', '{name} has id {id}, which you do not carry.', join=True)],
  [['FROM people', 'The names we want are here.'], ['JOIN stars ON', '`people.id = stars.person_id`. Many people act in many movies, so a link table sits between.'], ['JOIN movies ON', '`stars.movie_id = movies.id`.'], ["WHERE title = 'Toy Story'", 'Exact title, so no sequels.']], show='name')
k9 = [517820, 1046097, 331516]
level('Class of 2004', 'A query inside a query.', 'People who starred in a 2004 movie, oldest first',
  [step('movies', map(M, [377092, 332280, 1375666, 114709, 468569]), lambda r: r['year'] == 2004, ['WHERE movies.year'], 'year = 2004', 'The inner query runs first in your head.', 'year is {year}, not 2004.', key='id'),
   step('stars', [S(377092, 517820), S(377092, 1046097), S(332280, 1046097), S(332280, 331516), S(1375666, 138), S(114709, 158)], lambda r: r['movie_id'] in (377092, 332280), ['JOIN movies ON', 'SELECT stars.person_id'], 'movie_id = a movie you carry', 'The inner query returns a list of `person_id`. One id can be in it twice.', 'You carry no movie {movie_id}.', join=True, key='person_id'),
   step('people', map(P, k9 + [138, 158]), lambda r: r['id'] in k9, ['WHERE id IN'], 'id IN (your list)', '`IN` only asks "is it in the list?", so each person comes once.', '{name} is not in your list.', join=True)],
  [['WHERE id IN ( ... )', 'Keep people whose id is in the inner list.'], ['inner query', 'Returns the person_id of everyone in a 2004 movie.'], ['Why IN?', 'Rachel McAdams is in both movies, but she appears once. With a JOIN she would appear twice.'], ['ORDER BY birth', 'Earliest birth year first.']], show='name', order=dict(cols=['birth'], desc=False, text='ORDER BY birth'))
k10 = [111161, 68646, 71562, 468569]
level('Nine or better', 'Skip a table you do not need.', 'Directors of a movie rated at least 9.0',
  [step('ratings', map(R, k10 + [110912, 1375666, 109830]), lambda r: r['rating'] >= 9.0, ['WHERE ratings.rating'], 'rating >= 9.0', 'Start where the score is.', '{rating} is below 9.0.', key='movie_id'),
   step('directors', [D(111161, 1104), D(68646, 338), D(71562, 338), D(468569, 634240), D(110912, 233), D(1375666, 634240)], lambda r: r['movie_id'] in k10, ['JOIN ratings ON'], 'movie_id = a movie_id you carry', 'Both tables have `movie_id`, so they join directly. No need to visit movies.', 'You carry no movie {movie_id}.', join=True, key='person_id'),
   step('people', map(P, [1104, 338, 634240, 233, 399]), lambda r: r['id'] in (1104, 338, 634240), ['WHERE id IN'], 'id IN (your list)', 'Look up the names of the ids in the list.', '{name} is not in your list.', join=True)],
  [['directors JOIN ratings', 'Joined on `movie_id`, which both have. The movies table is not needed.'], ['rating >= 9.0', '9.0 itself counts.'], ['WHERE id IN', 'Coppola directed two of them but is listed once.']], show='name')
bo = [453562, 1825683, 5301662, 2473602, 2223990, 2404233]
level('Top five', 'Four tables and a LIMIT.', "Chadwick Boseman's five best rated movies",
  [step('people', map(P, [1569276, 158, 138, 102]), lambda r: r['name'] == 'Chadwick Boseman', ['WHERE people.name'], "name = 'Chadwick Boseman'", 'Start from the person.', 'This is {name}.', key='id'),
   step('stars', [S(m, 1569276) for m in bo] + [S(1375666, 138), S(114709, 158)], lambda r: r['person_id'] == 1569276, ['JOIN people ON'], 'person_id = 1569276', 'All of his acting credits.', 'This credit belongs to person {person_id}.', join=True, key='movie_id'),
   step('movies', map(M, bo + [1375666, 114709]), lambda r: r['id'] in bo, ['JOIN stars ON', 'FROM movies'], 'id = a movie_id you carry', 'Swap ids for titles.', 'His credits do not include id {id}.', join=True, key='id')] + mr(bo + [1375666], bo),
  [['Three JOINs', 'people to stars to movies to ratings, always id to id.'], ['ORDER BY rating DESC', 'Best first.'], ['LIMIT 5', 'Cuts the list *after* sorting, so you get the top five.']], show='title', order=dict(cols=['rating', 'title'], desc=True, limit=5, text='ORDER BY rating DESC ... LIMIT 5'))
jd, hb, both = [367594, 408236, 1014759, 325980, 99487], [367594, 408236, 1014759, 1504320], [367594, 408236, 1014759]
level('Double bill', 'Two lists, and a row must be in both.', 'Movies with both Johnny Depp and Helena Bonham Carter',
  [step('people', map(P, [136, 307, 138, 158]), lambda r: r['id'] == 136, ["'Johnny Depp'"], "name = 'Johnny Depp'", 'The first inner query is about him only.', 'First list: Johnny Depp. This is {name}.', key='id'),
   step('stars', [S(m, 136) for m in jd] + [S(1504320, 307), S(1375666, 138)], lambda r: r['person_id'] == 136, ['WHERE id IN', 'SELECT stars.movie_id'], 'person_id = 136', 'List A: every movie_id with him in it.', 'This credit belongs to person {person_id}.', join=True, key='movie_id', bag='A'),
   step('people', map(P, [307, 136, 701, 102]), lambda r: r['id'] == 307, ["'Helena Bonham Carter'"], "name = 'Helena Bonham Carter'", 'Now the second inner query.', 'Second list: Helena Bonham Carter. This is {name}.', key='id'),
   step('stars', [S(m, 307) for m in hb] + [S(325980, 136), S(112384, 102)], lambda r: r['person_id'] == 307, ['AND id IN', 'SELECT stars.movie_id'], 'person_id = 307', 'List B: every movie_id with her in it.', 'This credit belongs to person {person_id}.', join=True, key='movie_id', bag='B'),
   step('movies', map(M, both + [325980, 99487, 1504320]), lambda r: r['id'] in both, ['AND id IN', 'WHERE id IN'], 'id in list A *and* list B', '`AND` needs both to be true.', 'id {id} is in only one of your lists.', both=True)],
  [['id IN (Depp list)', 'Movie ids with Johnny Depp.'], ['AND id IN (HBC list)', 'Movie ids with Helena Bonham Carter.'], ['Why two lists?', "One credit row has one person. No single row can be both, so `name = 'A' AND name = 'B'` would find nothing."]], show='title')
kbm = [112384, 327056, 87277]; co = [158, 641, 209, 1475]
level('Six degrees', 'The final reel. Follow the chain and leave him out.', 'Everyone who starred in a movie with Kevin Bacon',
  [step('people', map(P, [102, 9323132, 158, 209]), lambda r: r['name'] == 'Kevin Bacon' and r['birth'] == 1958, ["WHERE name = 'Kevin Bacon'"], "name = 'Kevin Bacon' AND birth = 1958", 'Two people share the name. The birth year picks the right one. `WITH` saves his id under a name.', 'Check both: name {name}, birth {birth}.', key='id'),
   step('stars', [S(m, 102) for m in kbm] + [S(1375666, 138), S(114709, 158)], lambda r: r['person_id'] == 102, ['WHERE person_id IN'], 'person_id = 102', 'Innermost query: the movies he was in.', 'This credit belongs to person {person_id}.', join=True, key='movie_id'),
   step('stars', [S(112384, 158), S(112384, 641), S(327056, 209), S(87277, 1475), S(112384, 102), S(1375666, 138)], lambda r: r['movie_id'] in kbm, ['WHERE movie_id IN'], 'movie_id IN (his movies)', 'Same table again, now the other way: everyone in those movies. That includes him.', 'He was not in movie {movie_id}.', join=True, key='person_id'),
   step('people', map(P, co + [102, 138]), lambda r: r['id'] in co, ['AND id NOT IN', 'WHERE id IN'], 'id IN (your list) and NOT Kevin Bacon', '`NOT IN` takes him out again.', '{name} should not be in the result.', join=True)],
  [['WITH kevin_bacon AS', 'Names a small result so it can be used twice.'], ['AND birth = 1958', 'There are two Kevin Bacons in the database.'], ['stars twice', 'His id to his movies, then those movies to everyone in them.'], ['id NOT IN', 'He starred in his own movies, so he has to be removed.']], show='name')

GOALS = [
  ['Find the movies from 2008'], ['Find Emma Stone'], ['Find the movies from 2018 or later'], ['Find the ratings of exactly 10.0'],
  ['Find titles that start with Harry Potter'], ['Find the movies from 2012', 'Fetch their ratings'], ['Find the movies from 2010', 'Fetch their ratings'],
  ['Find the movie Toy Story', 'See who starred in it', 'Look up their names'], ['Find the movies from 2004', 'See who starred in them', 'Look up their names'],
  ['Find ratings of 9.0 or more', 'See who directed those movies', 'Look up their names'],
  ['Find Chadwick Boseman', 'See which movies he was in', 'Look up the titles', 'Fetch their ratings'],
  ['Find Johnny Depp', 'List his movies (list A)', 'Find Helena Bonham Carter', 'List her movies (list B)', 'Keep movies that are on both lists'],
  ['Find the right Kevin Bacon', 'See which movies he was in', 'See who else was in those movies', 'Look up the names, leave Kevin out']]
for l, g in zip(L, GOALS):
    assert len(l['steps']) == len(g); l['names'] = {}
    for s, t in zip(l['steps'], g):
        s['goal'] = t
        for r in s['rows']:  # helper names shown in small print next to the ids
            v = r['v']
            if 'movie_id' in v: l['names'][f"m{v['movie_id']}"] = M(v['movie_id'])['title']
            if 'person_id' in v: l['names'][f"p{v['person_id']}"] = P(v['person_id'])['name']

for i, (l, q) in enumerate(zip(L, sql)):  # run the real query on the sample and on the full database
    t = sqlite3.connect(':memory:'); t.executescript('create table movies(id integer primary key,title,year);create table people(id integer primary key,name,birth);create table stars(movie_id,person_id);create table directors(movie_id,person_id);create table ratings(movie_id,rating,votes);')
    for s in l['steps']:
        for r in s['rows']:
            v = r['v']; c = ','.join(v); ins = f"insert or ignore into {s['room']}({c}) select {','.join('?' * len(v))} where not exists(select 1 from {s['room']} where {' and '.join(k + ' is ?' for k in v)})"; t.execute(ins, [*v.values(), *v.values()])
    got = t.execute(q).fetchall(); full = db.execute(q).fetchall(); l['out'] = [list(r) for r in got]; l['full'] = f'{full[0][0]:.2f}' if l.get('agg') == 'AVG' else str(full[0][0]) if l.get('agg') else f'{len(full):,} row' + ('s' if len(full) != 1 else '')
    last = [r['v'] for r in l['steps'][-1]['rows'] if r['ok']]
    want = len(last) if not l.get('order', {}).get('limit') else min(len(last), l['order']['limit']); assert l.get('agg') or len(got) == want, (i + 1, got, last)
    print(f'q{i+1}', l['name'], '|', got, '| full:', l['full'])
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'moviedata.js')
open(out, 'w').write('// Generated by tools/make_movie_levels.py from movies.db. Rows are real, and `out` is what the submitted query returns for them.\nexport const MOVIE_LEVELS = [\n' + ',\n'.join('  ' + json.dumps(l, ensure_ascii=False) for l in L) + ',\n];\n')
