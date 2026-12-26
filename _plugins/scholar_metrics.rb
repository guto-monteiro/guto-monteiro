# frozen_string_literal: true

require 'json'
require 'net/http'
require 'nokogiri'
require 'date'
require 'zlib'

module Jekyll
  # Only read the public author profile once per production build. Paper pages,
  # search results and pagination are never scraped. A missing value stays nil.
  class ScholarMetrics < Generator
    safe true
    priority :low

    ID = /\A[A-Za-z0-9_-]{6,32}\z/
    MAX_BYTES = 2_000_000

    def generate(site)
      return unless site.config.dig('enable_publication_badges', 'google_scholar')

      profile = site.data.dig('socials', 'scholar_userid').to_s
      return unless ID.match?(profile)

      papers = site.collections.fetch('papers').docs.map(&:data)
      result = { 'profile' => profile, 'records' => {} }
      site.data['scholar_metrics'] = result
      restore(result, site.data['scholar_archive'], papers)
      return unless Jekyll.env == 'production' && ENV['GITHUB_ACTIONS'] == 'true'
      return unless ENV['GITHUB_REF'] == 'refs/heads/main' && ENV['GITHUB_EVENT_NAME'] != 'pull_request'

      restore(result, previous_release, papers)
      html = request('scholar.google.com', "/citations?user=#{profile}&hl=en&pagesize=100")
      fresh = html ? parse_profile(html, profile, papers) : nil
      if fresh
        result['summary'] = fresh['summary'] if fresh['summary']
        fresh['records'].each do |doi, record|
          saved = result['records'][doi]
          next if saved && saved['id'] == record['id'] && record['count'].nil?

          result['records'][doi] = record
        end
      end
      counts = result['records'].values.count { |record| valid_count?(record['count']) }
      Jekyll.logger.info 'Scholar:', "#{fresh ? 'Profile read' : 'Profile unavailable'}; #{counts} verified counts, #{result['records'].size} linked works."
    end

    private

    def request(host, path)
      body = +''
      Net::HTTP.start(host, 443, use_ssl: true, open_timeout: 4, read_timeout: 6, max_retries: 0) do |client|
        request = Net::HTTP::Get.new(path)
        request['User-Agent'] = 'MonteiroResearchSite/1.0 (+https://guto-monteiro.com/)'
        client.request(request) do |response|
          unless response.is_a?(Net::HTTPOK)
            Jekyll.logger.info 'Scholar:', "#{host} returned #{response.code}."
            return nil
          end
          response.read_body do |chunk|
            return nil if body.bytesize + chunk.bytesize > MAX_BYTES

            body << chunk
          end
        end
      end
      body.force_encoding('UTF-8').scrub
    rescue Timeout::Error, SocketError, IOError, SystemCallError, OpenSSL::SSL::SSLError,
           Net::HTTPBadResponse, Net::ProtocolError, Zlib::Error => e
      Jekyll.logger.info 'Scholar:', "No response from #{host} (#{e.class})."
      nil
    end

    # The archive seeds a clean checkout. A later dated production snapshot
    # takes precedence. A missing count never overwrites an observed count.
    def restore(result, source, papers)
      return unless source.is_a?(Hash) && source['profile'] == result['profile']

      summary = source['summary']
      if valid_summary?(summary) && summary['as_of'] >= result.dig('summary', 'as_of').to_s
        result['summary'] = summary.slice('citations', 'h_index', 'i10_index', 'as_of')
      end
      return unless source['records'].is_a?(Hash)

      papers.each do |paper|
        key = paper.fetch('doi')
        saved = source['records'][key]
        next unless saved.is_a?(Hash) && ID.match?(saved['id'].to_s)
        next if paper['google_scholar_id'] && saved['id'] != paper['google_scholar_id']
        next unless valid_date?(saved['as_of']) && (saved['count'].nil? || valid_count?(saved['count']))
        next if saved['as_of'] < result.dig('records', key, 'as_of').to_s
        next if saved['count'].nil? && result.dig('records', key, 'count')

        result['records'][key] = saved.slice('id', 'count', 'as_of')
      end
    end

    def previous_release
      body = request('raw.githubusercontent.com', '/guto-monteiro/guto-monteiro/gh-pages/assets/json/google-scholar.json')
      JSON.parse(body) if body
    rescue JSON::ParserError
      nil
    end

    def valid_count?(value)
      value.is_a?(Integer) && value >= 0
    end

    def valid_date?(value)
      value.is_a?(String) && value.match?(/\A\d{4}-\d\d-\d\d\z/) && Date.valid_date?(*value.split('-').map(&:to_i))
    end

    def valid_summary?(summary)
      summary.is_a?(Hash) && valid_date?(summary['as_of']) &&
        %w[citations h_index i10_index].all? { |key| valid_count?(summary[key]) }
    end

    def number(node)
      text = node&.text.to_s.strip
      return unless text.match?(/\A(?:\d+|\d{1,3}(?:,\d{3})+)\z/)

      text.delete(',').to_i
    end

    def normalize(title)
      title.to_s.unicode_normalize(:nfkd).downcase.gsub(/[^\p{L}\p{N}]+/, '')
    end

    def parse_profile(html, profile, papers)
      doc = Nokogiri::HTML.parse(html, nil, 'UTF-8')
      return unless doc.at_css('#gsc_prf_in') && doc.at_css('#gsc_a_b')

      today = Time.now.utc.strftime('%F')
      rows = doc.css('#gsc_a_b tr.gsc_a_tr').filter_map do |row|
        link = row.at_css('a.gsc_a_at')
        next unless link

        params = URI.decode_www_form(URI.parse(link['href'].to_s).query.to_s).to_h
        user, article = params['citation_for_view'].to_s.split(':', 2)
        next unless user == profile && ID.match?(article.to_s)

        { 'title' => normalize(link.text), 'id' => article, 'count' => number(row.at_css('.gsc_a_ac')), 'as_of' => today }
      end
      return if rows.empty?

      by_title = rows.group_by { |row| row['title'] }
      result = { 'records' => {} }
      papers.each do |paper|
        title = normalize(paper['title'])
        candidates = by_title.fetch(title, [])
        # Prefer an exact unique title, then an explicitly curated identifier.
        match = candidates.one? ? candidates.first : rows.find { |row| row['id'] == paper['google_scholar_id'] }
        result['records'][paper.fetch('doi')] = match.slice('id', 'count', 'as_of') if match
      end

      totals = doc.css('#gsc_rsb_st tbody tr').map { |row| number(row.at_css('td.gsc_rsb_std')) }
      if totals.size == 3 && totals.all? { |value| valid_count?(value) }
        result['summary'] = { 'citations' => totals[0], 'h_index' => totals[1], 'i10_index' => totals[2], 'as_of' => today }
      end
      result
    rescue URI::InvalidURIError, ArgumentError, EncodingError
      nil
    end
  end
end
