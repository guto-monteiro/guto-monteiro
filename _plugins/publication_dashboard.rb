# frozen_string_literal: true

module Jekyll
  # Build from the same DOI snapshot used by the paper badges. No network calls.
  class PublicationDashboard < Generator
    safe true
    priority :lowest

    COUNTRIES = {
      'BR' => 'Brazil', 'US' => 'United States', 'DE' => 'Germany',
      'NL' => 'Netherlands', 'PT' => 'Portugal'
    }.freeze

    def generate(site)
      snapshot = site.data.fetch('dimensions')
      context = site.data.fetch('publication_context')
      papers = site.collections.fetch('papers').docs.map(&:data)
      counts = Hash.new(0)
      affiliations = Hash.new(0)
      open_access = classified = verified = 0

      ranked = papers.filter_map do |paper|
        doi = paper.fetch('doi').downcase
        info = context.fetch(doi, {})
        classified += 1 unless info['oa'].nil?
        open_access += 1 if info['oa']
        countries = info.fetch('countries', []).uniq
        verified += 1 unless countries.empty?
        countries.each { |code| affiliations[code] += 1 }

        # A newly added paper may precede the next successful snapshot.
        record = snapshot.fetch('records')[doi]
        next unless record

        record.fetch('years').each { |year, count| counts[Integer(year, 10)] += count }
        { 'count' => record.fetch('total'), 'url' => paper.fetch('permalink'),
          'label' => info['label'] || paper['concept'] || paper['title'], 'title' => paper['title'] }
      end.sort_by { |row| [-row['count'], row['title']] }

      through = snapshot.fetch('as_of').to_s[0, 4].to_i
      years = ((counts.keys.min || through)..through).to_a
      peak = years.map { |y| counts[y] }.max.to_i
      most_cited = ranked.take(5).select { |row| row['count'].positive? }
      most_cited.each { |row| row['percent'] = (100.0 * row['count'] / ranked.first['count']).round(3) }
      site.data['dashboard'] = {
        'works' => papers.size, 'kinds' => papers.map { |p| p['kind'] }.tally,
        'covered' => ranked.size, 'citations' => ranked.sum { |row| row['count'] },
        'h_index' => ranked.each_with_index.count { |row, i| row['count'] > i },
        'top' => most_cited, 'through' => through,
        'annual' => years.map do |y|
          { 'year' => y, 'count' => counts[y], 'percent' => (100.0 * counts[y] / [1, peak].max).round(3) }
        end,
        'subtotal' => years.sum { |y| counts[y] },
        'later' => counts.select { |y, _| y > through }.sort,
        'years' => (years | counts.keys).sort.reverse,
        'oa' => open_access, 'classified' => classified,
        'oa_percent' => classified.positive? ? (100.0 * open_access / classified).round : nil,
        'first' => papers.count { |p| p['me'] == 0 },
        'verified' => verified,
        'countries' => COUNTRIES.map do |code, name|
          { 'code' => code, 'name' => name, 'count' => affiliations[code] }
        end
      }
    end
  end
end
