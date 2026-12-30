package sales;
class SpecialPricing implements Pricing {
    public Receipt quote() { return new Receipt(5); }
}
